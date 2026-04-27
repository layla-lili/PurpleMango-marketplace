package indexer

import (
	"backend/internal/indexer/models"
	"context"
	"fmt"
	"log"

	"github.com/gagliardetto/solana-go"
)

type Indexer struct {
	config Config
}

func New(config Config) *Indexer {
	return &Indexer{config: config}
}

func (i *Indexer) Start(ctx context.Context) error {
	if i.config.ProgramID == "" {
		return fmt.Errorf("empty program id in indexer config")
	}

	log.Printf("indexer starting: program=%s rpc=%s ws=%s", i.config.ProgramID, i.config.RPCURL, i.config.WSURL)

	// Initialize database
	db, err := models.NewDatabase(i.config.DatabaseURL)
	if err != nil {
		return fmt.Errorf("initialize database: %w", err)
	}
	defer db.Close()

	// Parse program ID
	programID := solana.MustPublicKeyFromBase58(i.config.ProgramID)

	checkpoint := NewCheckpoint()

	// Load checkpoint from database if it exists
	if slot, sig, total, err := db.GetLastCheckpoint(); err == nil && slot > 0 {
		log.Printf("loaded checkpoint from database: slot=%d sig=%s total=%d", slot, sig, total)
		checkpoint.loadFromDB(slot, sig, total)
	}

	logsCh := make(chan RawLog, 256)
	processor := NewProcessor(db, checkpoint)
	listener := NewListener(i.config.WSURL)
	poller := NewPoller(i.config.RPCURL, programID, checkpoint)

	processorErrCh := make(chan error, 1)
	go func() {
		processorErrCh <- processor.Run(ctx, logsCh)
	}()

	listenerErrCh := make(chan error, 1)
	go func() {
		listenerErrCh <- listener.Start(ctx, i.config.ProgramID, logsCh)
	}()

	pollerErrCh := make(chan error, 1)
	go func() {
		pollerErrCh <- poller.Start(ctx, logsCh)
	}()

	select {
	case <-ctx.Done():
		return nil
	case err := <-listenerErrCh:
		if err != nil {
			return fmt.Errorf("start listener: %w", err)
		}
		return nil
	case err := <-processorErrCh:
		if err != nil {
			return fmt.Errorf("run processor: %w", err)
		}
		return nil
	case err := <-pollerErrCh:
		if err != nil {
			return fmt.Errorf("run poller: %w", err)
		}
		return nil
	}

	return nil
}
