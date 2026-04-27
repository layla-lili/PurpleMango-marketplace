package indexer

import (
	"backend/internal/indexer/handlers"
	"context"
	"errors"
	"fmt"
	"log"
)

type Processor struct {
	nftListedHandler        handlers.NFTListedHandler
	nftSoldHandler          handlers.NFTSoldHandler
	listingCancelledHandler handlers.ListingCancelledHandler
	checkpoint              *Checkpoint
}

func NewProcessor(checkpoint *Checkpoint) *Processor {
	return &Processor{
		nftListedHandler:        handlers.NFTListedHandler{},
		nftSoldHandler:          handlers.NFTSoldHandler{},
		listingCancelledHandler: handlers.ListingCancelledHandler{},
		checkpoint:              checkpoint,
	}
}

func (p *Processor) Run(ctx context.Context, logs <-chan RawLog) error {
	for {
		select {
		case <-ctx.Done():
			return nil
		case raw, ok := <-logs:
			if !ok {
				return nil
			}

			event, err := DecodeEvent(raw.Logs)
			if err != nil {
				if errors.Is(err, ErrNoEvent) {
					continue
				}
				return fmt.Errorf("decode event for signature %s: %w", raw.Signature, err)
			}

			log.Printf(
				"decoded event: name=%s slot=%d signature=%s",
				event.EventName(),
				raw.Slot,
				raw.Signature,
			)

			if err := p.dispatch(raw, event); err != nil {
				return fmt.Errorf("dispatch event for signature %s: %w", raw.Signature, err)
			}

			p.checkpoint.Update(raw.Slot, raw.Signature)
		}
	}
}

func (p *Processor) dispatch(raw RawLog, event Event) error {
	switch e := event.(type) {
	case NFTListedEvent:
		return p.nftListedHandler.Handle(handlers.EventRecord{
			EventName: e.EventName(),
			Signature: raw.Signature,
			Slot:      raw.Slot,
			Mint:      e.Mint.String(),
			Seller:    e.Seller.String(),
			Listing:   e.Listing.String(),
			Price:     e.Price,
		})
	case NFTSoldEvent:
		return p.nftSoldHandler.Handle(handlers.EventRecord{
			EventName: e.EventName(),
			Signature: raw.Signature,
			Slot:      raw.Slot,
			Mint:      e.Mint.String(),
			Buyer:     e.Buyer.String(),
			Seller:    e.Seller.String(),
			Price:     e.Price,
		})
	case ListingCancelledEvent:
		return p.listingCancelledHandler.Handle(handlers.EventRecord{
			EventName: e.EventName(),
			Signature: raw.Signature,
			Slot:      raw.Slot,
			Mint:      e.Mint.String(),
			Seller:    e.Seller.String(),
		})
	default:
		return fmt.Errorf("unsupported event type %T", event)
	}
}
