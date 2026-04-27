package handlers

import (
	"backend/internal/indexer/models"
	"fmt"
	"log"
)

type NFTListedHandler struct {
	db *models.Database
}

func NewNFTListedHandler(db *models.Database) NFTListedHandler {
	return NFTListedHandler{db: db}
}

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

	// Create or update listing in database
	if err := h.db.CreateListing(event.Mint, event.Seller, event.Price, event.Signature, event.Slot); err != nil {
		log.Printf("error creating listing: %v", err)
		return err
	}

	// Log raw event for audit trail
	eventData := models.JSONB{
		"mint":    event.Mint,
		"seller":  event.Seller,
		"listing": event.Listing,
		"price":   event.Price,
	}
	if err := h.db.LogEvent(event.EventName, event.Signature, event.Slot, eventData); err != nil {
		log.Printf("error logging event: %v", err)
		return err
	}

	return nil
}
