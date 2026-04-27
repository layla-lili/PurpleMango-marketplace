package indexer

import (
	"fmt"
	"os"
	"strings"
)

type Config struct {
	RPCURL      string
	WSURL       string
	ProgramID   string
	DatabaseURL string
}

func LoadConfigFromEnv() (Config, error) {
	rpcURL := strings.TrimSpace(os.Getenv("SOLANA_RPC_URL"))
	wsURL := strings.TrimSpace(os.Getenv("SOLANA_WS_URL"))
	programID := strings.TrimSpace(os.Getenv("SOLANA_PROGRAM_ID"))
	databaseURL := strings.TrimSpace(os.Getenv("DATABASE_URL"))

	if rpcURL == "" {
		return Config{}, fmt.Errorf("missing SOLANA_RPC_URL")
	}
	if wsURL == "" {
		return Config{}, fmt.Errorf("missing SOLANA_WS_URL")
	}
	if programID == "" {
		return Config{}, fmt.Errorf("missing SOLANA_PROGRAM_ID")
	}

	return Config{
		RPCURL:      rpcURL,
		WSURL:       wsURL,
		ProgramID:   programID,
		DatabaseURL: databaseURL, // optional, can be empty for in-memory mode
	}, nil
}
