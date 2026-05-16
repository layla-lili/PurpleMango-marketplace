package models

import (
	"database/sql/driver"
	"encoding/json"
	"time"

	"github.com/gagliardetto/solana-go"
)

// NFTListing represents a listed NFT
type NFTListing struct {
	ID             uint       `gorm:"primaryKey"`
	Mint           string     `gorm:"index;uniqueIndex:idx_mint_active"`
	Seller         string     `gorm:"index"`
	Price          uint64     `gorm:"index"`
	Signature      string     `gorm:"uniqueIndex"`
	Slot           uint64     `gorm:"index"`
	ListedAt       time.Time  `gorm:"index"`
	Active         bool       `gorm:"default:true;index:idx_mint_active"`
	MintStatus     string     `gorm:"default:active;index"` // "active" or "stale"
	LastSyncedAt   *time.Time `gorm:"index"`                // when we last verified mint on-chain
	NeedsReconcile bool       `gorm:"default:false;index"`  // flag for stale/orphaned listings
	OriginalMint   string     `gorm:"index"`                // preserve old mint if reminted
	CreatedAt      time.Time
	UpdatedAt      time.Time
	DeletedAt      *time.Time `gorm:"index"`
}

// NFTSale represents a completed NFT sale
type NFTSale struct {
	ID        uint      `gorm:"primaryKey"`
	Mint      string    `gorm:"index"`
	Buyer     string    `gorm:"index"`
	Seller    string    `gorm:"index"`
	Price     uint64    `gorm:"index"`
	Signature string    `gorm:"uniqueIndex"`
	Slot      uint64    `gorm:"index"`
	SoldAt    time.Time `gorm:"index"`
	CreatedAt time.Time
	UpdatedAt time.Time
	DeletedAt *time.Time `gorm:"index"`
}

// EventLog stores raw event data for audit/replay
type EventLog struct {
	ID        uint   `gorm:"primaryKey"`
	EventName string `gorm:"index"`
	Signature string `gorm:"uniqueIndex;index:idx_event_sig"`
	Slot      uint64 `gorm:"index"`
	Data      JSONB  `gorm:"type:jsonb"`
	CreatedAt time.Time
}

// JSONB is a custom type for PostgreSQL JSONB columns
type JSONB map[string]interface{}

func (j JSONB) Value() (driver.Value, error) {
	return json.Marshal(j)
}

func (j *JSONB) Scan(value interface{}) error {
	bytes, _ := value.([]byte)
	return json.Unmarshal(bytes, &j)
}

// CheckpointData stores indexer progress
type CheckpointData struct {
	ID            uint `gorm:"primaryKey"`
	LastSlot      uint64
	LastSignature string
	TotalEvents   int64
	LastUpdatedAt time.Time
}

// MintRegistry tracks durable metadata/image references for minted NFTs.
type MintRegistry struct {
	ID            uint   `gorm:"primaryKey"`
	MintAddress   string `gorm:"uniqueIndex;index"`
	OwnerWallet   string `gorm:"index"`
	UtilityType   string `gorm:"index;default:collectible"`
	MetadataURI   string
	MetadataCID   string `gorm:"column:metadata_cid;index"`
	ImageURI      string
	ImageCID      string `gorm:"column:image_cid;index"`
	MintTx        string `gorm:"index"`
	Status        string `gorm:"index"`
	CreatedAt     time.Time
	UpdatedAt     time.Time
	LastMintedAt  *time.Time
	LastSyncedAt  *time.Time
	RecoveryNotes string
}

// EventPayload represents structured event data
type EventPayload struct {
	Mint      string `json:"mint,omitempty"`
	Seller    string `json:"seller,omitempty"`
	Buyer     string `json:"buyer,omitempty"`
	Price     uint64 `json:"price,omitempty"`
	Signature string `json:"signature"`
	Slot      uint64 `json:"slot"`
}

// MarshalJSON serializes public keys properly
func marshalPubkey(pk solana.PublicKey) string {
	return pk.String()
}
