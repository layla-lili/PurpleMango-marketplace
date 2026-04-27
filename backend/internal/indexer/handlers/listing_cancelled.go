package handlers

import (
	"fmt"
	"log"
)

type ListingCancelledHandler struct{}

func (h ListingCancelledHandler) Handle(event EventRecord) error {
	if event.EventName != "ListingCancelled" {
		return fmt.Errorf("unexpected event for ListingCancelledHandler: %s", event.EventName)
	}

	eventKey := event.EventName + ":" + event.Signature
	if !markProcessed(eventKey) {
		log.Printf("skip duplicate event: key=%s", eventKey)
		return nil
	}

	log.Printf(
		"handle ListingCancelled: sig=%s slot=%d mint=%s seller=%s",
		event.Signature,
		event.Slot,
		event.Mint,
		event.Seller,
	)

	// TODO: replace log with persistent listing status update.
	return nil
}
