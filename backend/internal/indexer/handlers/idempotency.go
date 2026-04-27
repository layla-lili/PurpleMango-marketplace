package handlers

import "sync"

var processedEventKeys sync.Map

func markProcessed(eventKey string) bool {
	_, exists := processedEventKeys.LoadOrStore(eventKey, struct{}{})
	return !exists
}
