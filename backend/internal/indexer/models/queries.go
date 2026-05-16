package models

import "gorm.io/gorm"

// GetActiveListings returns all active listings, paginated
func (db *Database) GetActiveListings(limit int, offset int) ([]NFTListing, error) {
	if db.conn == nil {
		return []NFTListing{}, nil // in-memory mode
	}

	var listings []NFTListing
	err := db.conn.
		Where("active = ?", true).
		Order("listed_at DESC").
		Limit(limit).
		Offset(offset).
		Find(&listings).Error
	return listings, err
}

// GetAllActiveListings returns all active listings without pagination.
func (db *Database) GetAllActiveListings() ([]NFTListing, error) {
	if db.conn == nil {
		return []NFTListing{}, nil // in-memory mode
	}

	var listings []NFTListing
	err := db.conn.
		Where("active = ?", true).
		Order("listed_at DESC").
		Find(&listings).Error
	return listings, err
}

// GetListingByMint returns a specific listing by mint address
func (db *Database) GetListingByMint(mint string) (*NFTListing, error) {
	if db.conn == nil {
		return nil, nil // in-memory mode
	}

	var listing NFTListing
	err := db.conn.Where("mint = ? AND active = ?", mint, true).First(&listing).Error
	if err == gorm.ErrRecordNotFound {
		err = db.conn.Where("original_mint = ? AND active = ?", mint, true).First(&listing).Error
		if err == gorm.ErrRecordNotFound {
			return nil, nil // not found
		}
	}
	return &listing, err
}

// GetSellerListings returns all active listings by a seller
func (db *Database) GetSellerListings(seller string, limit int, offset int) ([]NFTListing, error) {
	if db.conn == nil {
		return []NFTListing{}, nil // in-memory mode
	}

	var listings []NFTListing
	err := db.conn.
		Where("seller = ? AND active = ?", seller, true).
		Order("listed_at DESC").
		Limit(limit).
		Offset(offset).
		Find(&listings).Error
	return listings, err
}

// GetSalesHistory returns all completed sales, paginated
func (db *Database) GetSalesHistory(limit int, offset int) ([]NFTSale, error) {
	if db.conn == nil {
		return []NFTSale{}, nil // in-memory mode
	}

	var sales []NFTSale
	err := db.conn.
		Order("sold_at DESC").
		Limit(limit).
		Offset(offset).
		Find(&sales).Error
	return sales, err
}

// GetBuyerPurchases returns all NFTs purchased by a buyer
func (db *Database) GetBuyerPurchases(buyer string, limit int, offset int) ([]NFTSale, error) {
	if db.conn == nil {
		return []NFTSale{}, nil // in-memory mode
	}

	var sales []NFTSale
	err := db.conn.
		Where("buyer = ?", buyer).
		Order("sold_at DESC").
		Limit(limit).
		Offset(offset).
		Find(&sales).Error
	return sales, err
}

// GetSellerSales returns all sales by a seller
func (db *Database) GetSellerSales(seller string, limit int, offset int) ([]NFTSale, error) {
	if db.conn == nil {
		return []NFTSale{}, nil // in-memory mode
	}

	var sales []NFTSale
	err := db.conn.
		Where("seller = ?", seller).
		Order("sold_at DESC").
		Limit(limit).
		Offset(offset).
		Find(&sales).Error
	return sales, err
}

// GetSalesByMint returns all sales for a specific mint
func (db *Database) GetSalesByMint(mint string, limit int, offset int) ([]NFTSale, error) {
	if db.conn == nil {
		return []NFTSale{}, nil // in-memory mode
	}

	var sales []NFTSale
	err := db.conn.
		Where("mint = ?", mint).
		Order("sold_at DESC").
		Limit(limit).
		Offset(offset).
		Find(&sales).Error
	return sales, err
}

// ListingStats returns counts for dashboard
type ListingStats struct {
	ActiveListings int64
	TotalSales     int64
	TotalVolume    uint64
}

// GetStats returns marketplace statistics
func (db *Database) GetStats() (*ListingStats, error) {
	if db.conn == nil {
		return &ListingStats{}, nil // in-memory mode
	}

	var stats ListingStats

	// Count active listings
	db.conn.Model(&NFTListing{}).Where("active = ?", true).Count(&stats.ActiveListings)

	// Count total sales and volume
	var totalVolume int64
	db.conn.Model(&NFTSale{}).Count(&stats.TotalSales)
	db.conn.Model(&NFTSale{}).Select("COALESCE(SUM(price), 0)").Row().Scan(&totalVolume)
	stats.TotalVolume = uint64(totalVolume)

	return &stats, nil
}
