package indexer

import "context"

type RawLog struct {
	Signature string
	Logs      []string
}

type Listener struct{}

func NewListener() *Listener {
	return &Listener{}
}

func (l *Listener) Start(ctx context.Context, programID string, out chan<- RawLog) error {
	_ = ctx
	_ = programID
	_ = out
	// TODO: subscribe to program logs over WebSocket and push them into out.
	return nil
}
