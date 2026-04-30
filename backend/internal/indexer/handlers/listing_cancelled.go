package handlers

import (
	"backend/internal/indexer/models"
	"fmt"
	"log"
)

type ListingCancelledHandler struct {
	db *models.Database
}

func NewListingCancelledHandler(db *models.Database) ListingCancelledHandler {
	return ListingCancelledHandler{db: db}
}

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
		"handle ListingCancelled: sig=%s slot=%d mint=%s seller=%s listing=%s",
		event.Signature,
		event.Slot,
		event.Mint,
		event.Seller,
		event.Listing,
	)

	// Mark listing as cancelled
	if err := h.db.CancelListing(event.Mint, event.Signature, event.Slot); err != nil {
		log.Printf("error cancelling listing: %v", err)
		return err
	}

	// Log raw event for audit trail
	eventData := models.JSONB{
		"mint":    event.Mint,
		"seller":  event.Seller,
		"listing": event.Listing,
	}
	if err := h.db.LogEvent(event.EventName, event.Signature, event.Slot, eventData); err != nil {
		log.Printf("error logging event: %v", err)
		return err
	}

	return nil
}
