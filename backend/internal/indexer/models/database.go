package models

import (
	"fmt"
	"log"
	"strings"
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// Database wraps the GORM connection
type Database struct {
	conn *gorm.DB
}

// NewDatabase initializes database connection and runs migrations
func NewDatabase(dsn string) (*Database, error) {
	if dsn == "" {
		// In-memory mode for development without DB
		log.Println("database: using in-memory mode (DATABASE_URL not set)")
		return &Database{conn: nil}, nil
	}

	conn, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		return nil, fmt.Errorf("failed to connect to database: %w", err)
	}

	// Auto-migrate models
	if err := conn.AutoMigrate(
		&NFTListing{},
		&NFTSale{},
		&EventLog{},
		&CheckpointData{},
		&MintRegistry{},
	); err != nil {
		return nil, fmt.Errorf("failed to run migrations: %w", err)
	}

	log.Println("database: connected and migrated")
	return &Database{conn: conn}, nil
}

// CreateListing inserts or updates an NFT listing
func (db *Database) CreateListing(mint, seller string, price uint64, signature string, slot uint64) error {
	if db.conn == nil {
		return nil // in-memory mode
	}

	// Use a transaction to avoid races against the unique partial index on (mint) WHERE active=true
	tx := db.conn.Begin()

	// Deactivate any existing active listing for this mint first
	if err := tx.Model(&NFTListing{}).
		Where("mint = ? AND active = ?", mint, true).
		Updates(map[string]interface{}{"active": false}).Error; err != nil {
		tx.Rollback()
		return err
	}

	listing := NFTListing{
		Mint:      mint,
		Seller:    seller,
		Price:     price,
		Signature: signature,
		Slot:      slot,
		ListedAt:  timeNow(),
		Active:    true,
	}

	if err := tx.Create(&listing).Error; err != nil {
		// Unique partial index on active listing for a mint may cause 23505
		// (idx_mint_active) if concurrent processors race to insert. Treat
		// that case as idempotent and return success so the indexer doesn't
		// crash. For other errors, return as-is.
		if strings.Contains(err.Error(), "idx_mint_active") {
			tx.Rollback()
			log.Printf("CreateListing: unique active listing exists for mint %s, ignoring race", mint)
			return nil
		}

		tx.Rollback()
		return err
	}

	return tx.Commit().Error
}

// CompleteSale marks a listing as sold and creates a sale record
func (db *Database) CompleteSale(mint, buyer, seller string, price uint64, signature string, slot uint64) error {
	if db.conn == nil {
		return nil // in-memory mode
	}

	tx := db.conn.Begin()

	// Update listing to inactive
	if err := tx.Model(&NFTListing{}).
		Where("mint = ? AND active = ?", mint, true).
		Updates(map[string]interface{}{"active": false}).Error; err != nil {
		// If a unique constraint race occurs during concurrent operations,
		// swallow the specific idx_mint_active error to keep processing.
		if strings.Contains(err.Error(), "idx_mint_active") {
			tx.Rollback()
			log.Printf("CompleteSale: unique active listing race for mint %s, ignoring", mint)
			return nil
		}

		tx.Rollback()
		return err
	}

	// Create sale record
	sale := NFTSale{
		Mint:      mint,
		Buyer:     buyer,
		Seller:    seller,
		Price:     price,
		Signature: signature,
		Slot:      slot,
		SoldAt:    timeNow(),
	}

	if err := tx.Create(&sale).Error; err != nil {
		tx.Rollback()
		return err
	}

	return tx.Commit().Error
}

// CancelListing marks a listing as cancelled
func (db *Database) CancelListing(mint string, signature string, slot uint64) error {
	if db.conn == nil {
		return nil // in-memory mode
	}

	tx := db.conn.Begin()

	res := tx.Model(&NFTListing{}).
		Where("mint = ? AND active = ?", mint, true).
		Updates(map[string]interface{}{"active": false})

	if res.Error != nil {
		tx.Rollback()
		return res.Error
	}

	// If no rows were affected, treat as idempotent success
	if res.RowsAffected == 0 {
		tx.Commit()
		return nil
	}

	return tx.Commit().Error
}

// LogEvent stores raw event data
func (db *Database) LogEvent(eventName, signature string, slot uint64, data JSONB) error {
	if db.conn == nil {
		return nil // in-memory mode
	}

	event := EventLog{
		EventName: eventName,
		Signature: signature,
		Slot:      slot,
		Data:      data,
	}

	// Ignore duplicate signature inserts — events may be observed twice
	// and the signature has a unique constraint (idx_event_logs_signature).
	return db.conn.Clauses(clause.OnConflict{DoNothing: true}).Create(&event).Error
}

// GetEventLogs returns raw event logs, optionally filtered by event name.
func (db *Database) GetEventLogs(eventName string, limit, offset int) ([]EventLog, error) {
	if db.conn == nil {
		return []EventLog{}, nil // in-memory mode
	}

	query := db.conn.Model(&EventLog{})
	if strings.TrimSpace(eventName) != "" {
		query = query.Where("event_name = ?", eventName)
	}

	var events []EventLog
	err := query.
		Order("slot DESC").
		Order("created_at DESC").
		Limit(limit).
		Offset(offset).
		Find(&events).Error
	return events, err
}

// UpdateCheckpoint updates indexer progress
func (db *Database) UpdateCheckpoint(lastSlot uint64, lastSignature string, totalEvents int64) error {
	if db.conn == nil {
		return nil // in-memory mode
	}

	checkpoint := CheckpointData{
		ID:            1, // singleton row
		LastSlot:      lastSlot,
		LastSignature: lastSignature,
		TotalEvents:   totalEvents,
		LastUpdatedAt: timeNow(),
	}

	return db.conn.Clauses(clause.OnConflict{
		UpdateAll: true,
	}).Create(&checkpoint).Error
}

// GetLastCheckpoint retrieves stored progress
func (db *Database) GetLastCheckpoint() (slot uint64, signature string, total int64, err error) {
	if db.conn == nil {
		return 0, "", 0, nil // in-memory mode
	}

	var checkpoint CheckpointData
	err = db.conn.Model(&CheckpointData{}).Order("last_updated_at DESC").First(&checkpoint).Error
	if err != nil && err != gorm.ErrRecordNotFound {
		return 0, "", 0, err
	}

	return checkpoint.LastSlot, checkpoint.LastSignature, checkpoint.TotalEvents, nil
}

// GetConn returns underlying GORM connection
func (db *Database) GetConn() *gorm.DB {
	return db.conn
}

// UpsertMintRegistry creates or updates a mint registry record.
func (db *Database) UpsertMintRegistry(record MintRegistry) error {
	if db.conn == nil {
		return nil // in-memory mode
	}

	if strings.TrimSpace(record.Status) == "" {
		record.Status = "minted"
	}

	now := timeNow()
	record.LastMintedAt = &now
	record.LastSyncedAt = &now

	// Use explicit assignments to avoid relying on EXCLUDED column references
	return db.conn.Clauses(clause.OnConflict{
		Columns: []clause.Column{{Name: "mint_address"}},
		DoUpdates: clause.Assignments(map[string]interface{}{
			"owner_wallet":   record.OwnerWallet,
			"utility_type":   record.UtilityType,
			"metadata_uri":   record.MetadataURI,
			"metadata_cid":   record.MetadataCID,
			"image_uri":      record.ImageURI,
			"image_cid":      record.ImageCID,
			"mint_tx":        record.MintTx,
			"status":         record.Status,
			"last_minted_at": record.LastMintedAt,
			"last_synced_at": record.LastSyncedAt,
			"recovery_notes": record.RecoveryNotes,
			"updated_at":     timeNow(),
		}),
	}).Create(&record).Error
}

// GetMintRegistry retrieves a mint registry record by mint address.
func (db *Database) GetMintRegistry(mintAddress string) (*MintRegistry, error) {
	if db.conn == nil {
		return nil, nil // in-memory mode
	}

	var record MintRegistry
	err := db.conn.Where("mint_address = ?", mintAddress).First(&record).Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}

	return &record, nil
}

// Close closes database connection
func (db *Database) Close() error {
	if db.conn == nil {
		return nil
	}
	sqlDB, err := db.conn.DB()
	if err != nil {
		return err
	}
	return sqlDB.Close()
}

// MarkListingsAsStale marks a batch of mints as stale/orphaned after chain reset.
// This is used during reconciliation when a mint no longer exists on-chain.
func (db *Database) MarkListingsAsStale(staleMints []string) error {
	if db.conn == nil {
		return nil // in-memory mode
	}
	if len(staleMints) == 0 {
		return nil
	}

	now := timeNow()
	return db.conn.Model(&NFTListing{}).
		Where("mint IN ?", staleMints).
		Updates(map[string]interface{}{
			"active":          false,
			"mint_status":     "stale",
			"needs_reconcile": true,
			"last_synced_at":  now,
		}).Error
}

// GetListingsNeedingReconcile retrieves all listings marked as needing reconciliation.
func (db *Database) GetListingsNeedingReconcile() ([]NFTListing, error) {
	if db.conn == nil {
		return []NFTListing{}, nil // in-memory mode
	}

	var listings []NFTListing
	err := db.conn.Where("needs_reconcile = ? OR mint_status = ?", true, "stale").
		Order("created_at DESC").
		Find(&listings).Error
	return listings, err
}

// MarkListingReconciled marks a listing as reconciled (reminted or recovered).
func (db *Database) MarkListingReconciled(mint string) error {
	if db.conn == nil {
		return nil // in-memory mode
	}

	now := timeNow()
	return db.conn.Model(&NFTListing{}).
		Where("mint = ?", mint).
		Updates(map[string]interface{}{
			"mint_status":     "active",
			"needs_reconcile": false,
			"last_synced_at":  now,
		}).Error
}

// RemapListingMint updates a stale listing to a new mint after reminting.
// If the listing doesn't exist, creates a new one with the recovered mint.
func (db *Database) RemapListingMint(oldMint, newMint, mintTx string) (*NFTListing, error) {
	if db.conn == nil {
		return nil, nil // in-memory mode
	}

	if strings.TrimSpace(oldMint) == "" || strings.TrimSpace(newMint) == "" {
		return nil, fmt.Errorf("old mint and new mint are required")
	}

	tx := db.conn.Begin()
	var listing NFTListing
	err := tx.Where("mint = ? OR original_mint = ?", oldMint, oldMint).First(&listing).Error

	// If listing not found, create a new recovery record
	if err != nil {
		if !strings.Contains(err.Error(), "record not found") {
			tx.Rollback()
			return nil, fmt.Errorf("failed to query listing: %w", err)
		}

		now := timeNow()
		newListing := NFTListing{
			Mint:           newMint,
			OriginalMint:   oldMint,
			Signature:      mintTx,
			Active:         true,
			MintStatus:     "active",
			NeedsReconcile: false,
			LastSyncedAt:   &now,
		}

		if err := tx.Create(&newListing).Error; err != nil {
			tx.Rollback()
			return nil, fmt.Errorf("failed to create recovery record: %w", err)
		}

		if err := tx.Commit().Error; err != nil {
			return nil, err
		}

		return &newListing, nil
	}

	now := timeNow()
	updates := map[string]interface{}{
		"mint":            newMint,
		"original_mint":   oldMint,
		"signature":       mintTx,
		"active":          true,
		"mint_status":     "active",
		"needs_reconcile": false,
		"last_synced_at":  now,
		"updated_at":      now,
	}
	if err := tx.Model(&NFTListing{}).Where("id = ?", listing.ID).Updates(updates).Error; err != nil {
		tx.Rollback()
		return nil, fmt.Errorf("failed to update listing: %w", err)
	}

	if err := tx.Commit().Error; err != nil {
		return nil, err
	}

	listing.Mint = newMint
	listing.OriginalMint = oldMint
	listing.Signature = mintTx
	listing.Active = true
	listing.MintStatus = "active"
	listing.NeedsReconcile = false
	listing.LastSyncedAt = &now
	return &listing, nil
}

// GetStaleListing checks if a listing with the given mint should be marked as stale.
// Returns true if listing exists but no active mint found on-chain (simplified check).
func (db *Database) GetStaleListing(mint string) (*NFTListing, error) {
	if db.conn == nil {
		return nil, nil // in-memory mode
	}

	var listing NFTListing
	err := db.conn.Where("mint = ? AND active = ?", mint, true).First(&listing).Error
	if err != nil && err != gorm.ErrRecordNotFound {
		return nil, err
	}
	if err == gorm.ErrRecordNotFound {
		return nil, nil
	}
	return &listing, nil
}

// SyncMintStatus updates a listing's status based on chain verification.
// If onChain is false, marks as stale; if true, marks as active.
func (db *Database) SyncMintStatus(mint string, onChain bool) error {
	if db.conn == nil {
		return nil // in-memory mode
	}

	status := "active"
	active := true
	needsReconcile := false

	if !onChain {
		status = "stale"
		active = false
		needsReconcile = true
	}

	now := timeNow()
	return db.conn.Model(&NFTListing{}).
		Where("mint = ?", mint).
		Updates(map[string]interface{}{
			"mint_status":     status,
			"active":          active,
			"needs_reconcile": needsReconcile,
			"last_synced_at":  now,
		}).Error
}

// timeNow returns current time
func timeNow() time.Time {
	return time.Now().UTC()
}
