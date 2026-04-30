package handlers

import (
	"backend/internal/indexer/models"
	"fmt"
	"log"
)

type NFTSoldHandler struct {
	db *models.Database
}

func NewNFTSoldHandler(db *models.Database) NFTSoldHandler {
	return NFTSoldHandler{db: db}
}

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
		"handle NFTSold: sig=%s slot=%d mint=%s buyer=%s seller=%s listing=%s price=%d",
		event.Signature,
		event.Slot,
		event.Mint,
		event.Buyer,
		event.Seller,
		event.Listing,
		event.Price,
	)

	// Complete sale transactionally
	if err := h.db.CompleteSale(event.Mint, event.Buyer, event.Seller, event.Price, event.Signature, event.Slot); err != nil {
		log.Printf("error completing sale: %v", err)
		return err
	}

	// Log raw event for audit trail
	eventData := models.JSONB{
		"mint":    event.Mint,
		"buyer":   event.Buyer,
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
