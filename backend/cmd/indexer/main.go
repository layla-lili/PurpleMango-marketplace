package main

import (
	"context"
	"log"
	"os"
	"os/signal"
	"syscall"

	"backend/internal/indexer"
)

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	app := indexer.New()
	if err := app.Start(ctx); err != nil {
		log.Printf("indexer stopped with error: %v", err)
		os.Exit(1)
	}
}
