package indexer

import "context"

type Indexer struct{}

func New() *Indexer {
	return &Indexer{}
}

func (i *Indexer) Start(ctx context.Context) error {
	_ = ctx
	// Phase 3 scaffold:
	// - load config
	// - connect to Solana WebSocket
	// - start log listener goroutine
	// - route decoded events to handlers
	// - persist idempotently to storage
	return nil
}
