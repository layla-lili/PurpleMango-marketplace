package handlers

import (
	"fmt"
	"log"
)

type NFTSoldHandler struct{}

func (h NFTSoldHandler) Handle(event EventRecord) error {
	if event.EventName != "NFTSold" {
		return fmt.Errorf("unexpected event for NFTSoldHandler: %s", event.EventName)
	}

	eventKey := event.EventName + ":" + event.Signature
	if !markProcessed(eventKey) {
		log.Printf("skip duplicate event: key=%s", eventKey)
		return nil
	}

	log.Printf(
		"handle NFTSold: sig=%s slot=%d mint=%s buyer=%s seller=%s price=%d",
		event.Signature,
		event.Slot,
		event.Mint,
		event.Buyer,
		event.Seller,
		event.Price,
	)

	// TODO: replace log with transactional listing close + sale history insert.
	return nil
}
