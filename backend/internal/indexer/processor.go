package indexer

import "context"

type Processor struct{}

func NewProcessor() *Processor {
	return &Processor{}
}

func (p *Processor) Run(ctx context.Context, logs <-chan RawLog) error {
	_ = ctx
	_ = logs
	// TODO: decode logs, dispatch events, and write to storage.
	return nil
}
