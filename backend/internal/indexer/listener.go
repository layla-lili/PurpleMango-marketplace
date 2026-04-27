package indexer

import (
	"context"
	"fmt"
	"log"
	"time"

	"github.com/gagliardetto/solana-go"
	"github.com/gagliardetto/solana-go/rpc"
	"github.com/gagliardetto/solana-go/rpc/ws"
)

type RawLog struct {
	Signature string
	Logs      []string
	Slot      uint64
}

type Listener struct {
	wsURL string
}

func NewListener(wsURL string) *Listener {
	return &Listener{wsURL: wsURL}
}

func (l *Listener) Start(ctx context.Context, programID string, out chan<- RawLog) error {
	programKey, err := solana.PublicKeyFromBase58(programID)
	if err != nil {
		return fmt.Errorf("invalid program id: %w", err)
	}

	backoff := time.Second
	for {
		if err := l.runSubscription(ctx, programKey, out); err != nil {
			if ctx.Err() != nil {
				return nil
			}
			log.Printf("listener reconnecting after error: %v", err)
			select {
			case <-ctx.Done():
				return nil
			case <-time.After(backoff):
			}
			if backoff < 30*time.Second {
				backoff *= 2
				if backoff > 30*time.Second {
					backoff = 30 * time.Second
				}
			}
			continue
		}
		return nil
	}
}

func (l *Listener) runSubscription(ctx context.Context, programKey solana.PublicKey, out chan<- RawLog) error {
	if l.wsURL == "" {
		return fmt.Errorf("empty websocket url")
	}

	client, err := ws.Connect(ctx, l.wsURL)
	if err != nil {
		return fmt.Errorf("connect websocket: %w", err)
	}
	defer client.Close()

	sub, err := client.LogsSubscribeMentions(programKey, rpc.CommitmentConfirmed)
	if err != nil {
		return fmt.Errorf("subscribe program logs: %w", err)
	}
	defer sub.Unsubscribe()

	log.Printf("listener subscribed to program logs: %s", programKey.String())

	for {
		result, err := sub.Recv(ctx)
		if err != nil {
			if ctx.Err() != nil {
				return nil
			}
			return fmt.Errorf("receive log result: %w", err)
		}
		if result == nil {
			continue
		}

		raw := RawLog{
			Signature: result.Value.Signature.String(),
			Logs:      result.Value.Logs,
			Slot:      result.Context.Slot,
		}

		select {
		case <-ctx.Done():
			return nil
		case out <- raw:
		}
	}
}
