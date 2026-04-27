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

	cfg, err := indexer.LoadConfigFromEnv()
	if err != nil {
		log.Printf("invalid indexer configuration: %v", err)
		os.Exit(1)
	}

	app := indexer.New(cfg)
	if err := app.Start(ctx); err != nil {
		log.Printf("indexer stopped with error: %v", err)
		os.Exit(1)
	}
}
