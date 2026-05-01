package indexer

import (
	"context"
	"log"
	"time"

	"github.com/gagliardetto/solana-go"
	"github.com/gagliardetto/solana-go/rpc"
)

type Poller struct {
	rpcURL     string
	programID  solana.PublicKey
	checkpoint *Checkpoint
}

func NewPoller(rpcURL string, programID solana.PublicKey, checkpoint *Checkpoint) *Poller {
	return &Poller{
		rpcURL:     rpcURL,
		programID:  programID,
		checkpoint: checkpoint,
	}
}

func (p *Poller) Start(ctx context.Context, out chan<- RawLog) error {
	ticker := time.NewTicker(10 * time.Second)
	defer ticker.Stop()

	client := rpc.New(p.rpcURL)

	for {
		select {
		case <-ctx.Done():
			return nil
		case <-ticker.C:
			lastSlot := p.checkpoint.GetSlot()
			if lastSlot == 0 {
				log.Printf("poller: checkpoint empty, skipping backfill")
				continue
			}

			health, err := client.GetHealth(ctx)
			if err != nil {
				log.Printf("poller: health check failed: %v", err)
				continue
			}

			if health != "ok" {
				log.Printf("poller: unhealthy RPC: %s", health)
				continue
			}

			slot, err := client.GetSlot(ctx, rpc.CommitmentFinalized)
			if err != nil {
				log.Printf("poller: get finalized slot failed: %v", err)
				continue
			}
			if slot <= lastSlot {
				continue // no gap, nothing to backfill
			}
			gap := slot - lastSlot

		
			if gap > 100 {
				log.Printf(
					"poller: detected large gap: last_processed=%d current_finalized=%d gap=%d",
					lastSlot,
					slot,
					gap,
				)
				p.backfillMissedTransactions(ctx, client, lastSlot, out)
			} else if gap <= 0 {
				log.Printf("poller: no gap detected (processed=%d, current=%d)", lastSlot, slot)
			} else {
				log.Printf(
					"poller: small gap detected: last_processed=%d current_finalized=%d gap=%d",
					lastSlot,
					slot,
					gap,
				)
				p.backfillMissedTransactions(ctx, client, lastSlot, out)
			}
		}
	}
}

func (p *Poller) backfillMissedTransactions(ctx context.Context, client *rpc.Client, lastSlot uint64, out chan<- RawLog) {
	// Get recent signatures for the program
	sigs, err := client.GetSignaturesForAddress(ctx, p.programID)
	if err != nil {
		log.Printf("poller: failed to get signatures: %v", err)
		return
	}

	if len(sigs) == 0 {
		log.Printf("poller: no signatures found for backfill")
		return
	}

	backfilled := 0
	for _, sig := range sigs {
		if sig.Slot <= lastSlot {
			// Already processed, stop here
			break
		}

		// Get full transaction
		tx, err := client.GetTransaction(ctx, sig.Signature, &rpc.GetTransactionOpts{
			Commitment: rpc.CommitmentFinalized,
		})
		if err != nil {
			log.Printf("poller: failed to get transaction %s: %v", sig.Signature.String(), err)
			continue
		}

		if tx == nil || tx.Meta == nil {
			log.Printf("poller: transaction %s missing meta", sig.Signature.String())
			continue
		}

		// Extract logs from transaction meta
		logs := tx.Meta.LogMessages
		if len(logs) == 0 {
			// No logs, skip
			continue
		}

		// Create RawLog entry and push to processor
		rawLog := RawLog{
			Signature: sig.Signature.String(),
			Logs:      logs,
			Slot:      sig.Slot,
		}

		select {
		case out <- rawLog:
			backfilled++
		case <-ctx.Done():
			return
		}
	}

	if backfilled > 0 {
		log.Printf("poller: backfilled %d transactions since slot %d", backfilled, lastSlot)
	}
}
