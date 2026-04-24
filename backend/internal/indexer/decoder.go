package indexer

import "errors"

type Event interface {
	EventName() string
}

var ErrNoEvent = errors.New("no indexer event found in logs")

func DecodeEvent(logs []string) (Event, error) {
	_ = logs
	// TODO: detect Anchor event discriminators and decode typed events.
	return nil, ErrNoEvent
}
