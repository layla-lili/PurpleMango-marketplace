package handlers

import (
	"fmt"
	"log"
)

type NFTListedHandler struct{}

func (h NFTListedHandler) Handle(event EventRecord) error {
	if event.EventName != "NFTListed" {
		return fmt.Errorf("unexpected event for NFTListedHandler: %s", event.EventName)
	}

	eventKey := event.EventName + ":" + event.Signature
	if !markProcessed(eventKey) {
		log.Printf("skip duplicate event: key=%s", eventKey)
		return nil
	}

	log.Printf(
		"handle NFTListed: sig=%s slot=%d mint=%s seller=%s listing=%s price=%d",
		event.Signature,
		event.Slot,
		event.Mint,
		event.Seller,
		event.Listing,
		event.Price,
	)

	// TODO: replace log with persistent upsert to listings table.
	return nil
}
