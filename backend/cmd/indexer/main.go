package main

import (
	"context"
	"log"
	"os"
	"os/signal"
	"syscall"

	"github.com/joho/godotenv"

	"backend/internal/api"
	"backend/internal/indexer"
	"backend/internal/indexer/models"
)

// import _ "github.com/joho/godotenv/autoload"

// @title NFT Marketplace API
// @version 1.0
// @description NFT marketplace API with indexer-backed listings, portfolio, sales, and AI mint helpers.
// @BasePath /
// @schemes http

func main() {
	// Try loading .env from the root directory first, fallback to current dir
	err := godotenv.Load("../../.env")
	if err != nil {
		err = godotenv.Load(".env")
	}
	if err != nil {
		log.Println("No .env file found, relying on environment variables")
	}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	cfg, err := indexer.LoadConfigFromEnv()
	if err != nil {
		log.Printf("invalid indexer configuration: %v", err)
		os.Exit(1)
	}

	// Initialize database
	db, err := models.NewDatabase(cfg.DatabaseURL)
	if err != nil {
		log.Printf("database initialization failed: %v", err)
		os.Exit(1)
	}
	defer db.Close()

	// Create channels for worker errors
	indexerErrCh := make(chan error, 1)
	apiErrCh := make(chan error, 1)

	// Start indexer
	indexerApp := indexer.New(cfg)
	go func() {
		indexerErrCh <- indexerApp.Start(ctx)
	}()

	// Start API server
	apiServer := api.NewAPIServer(db, cfg.RPCURL)
	go func() {
		apiErrCh <- apiServer.Start(":8080")
	}()

	log.Println("marketplace starting: indexer + api server")

	// Wait for first error or context cancellation
	select {
	case <-ctx.Done():
		log.Println("shutdown signal received")
	case err := <-indexerErrCh:
		if err != nil {
			log.Printf("indexer error: %v", err)
			os.Exit(1)
		}
	case err := <-apiErrCh:
		if err != nil {
			log.Printf("api server error: %v", err)
			os.Exit(1)
		}
	}
}
