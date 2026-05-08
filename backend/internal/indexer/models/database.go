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
		if err != nil && strings.Contains(err.Error(), "idx_mint_active") {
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
		if err != nil && strings.Contains(err.Error(), "idx_mint_active") {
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

// timeNow returns current time
func timeNow() time.Time {
	return time.Now().UTC()
}
