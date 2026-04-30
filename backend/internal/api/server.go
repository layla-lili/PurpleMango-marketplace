package api

import (
	"backend/internal/indexer/models"
	"strconv"

	"github.com/gin-gonic/gin"
)

type APIServer struct {
	db     *models.Database
	router *gin.Engine
}

func NewAPIServer(db *models.Database) *APIServer {
	gin.SetMode(gin.ReleaseMode)
	router := gin.New()
	router.Use(gin.Logger(), gin.Recovery())

	api := &APIServer{
		db:     db,
		router: router,
	}

	// Register routes
	api.registerRoutes()

	return api
}

func (a *APIServer) registerRoutes() {
	// Health check
	a.router.GET("/health", a.health)

	// Marketplace stats
	a.router.GET("/stats", a.getStats)

	// Listings endpoints
	a.router.GET("/listings", a.getListings)
	a.router.GET("/listings/:mint", a.getListing)
	a.router.GET("/nfts/:mint", a.getNFT)
	a.router.GET("/sellers/:seller/listings", a.getSellerListings)
	a.router.GET("/portfolio/:wallet", a.getPortfolio)

	// Sales history
	a.router.GET("/sales", a.getSalesHistory)
	a.router.GET("/buyers/:buyer/purchases", a.getBuyerPurchases)
	a.router.GET("/sellers/:seller/sales", a.getSellerSales)
}

func (a *APIServer) Start(addr string) error {
	return a.router.Run(addr)
}

// Health check endpoint
func (a *APIServer) health(c *gin.Context) {
	c.JSON(200, gin.H{
		"status": "ok",
	})
}

// GET /stats - Marketplace statistics
func (a *APIServer) getStats(c *gin.Context) {
	stats, err := a.db.GetStats()
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	c.JSON(200, gin.H{
		"active_listings": stats.ActiveListings,
		"total_sales":     stats.TotalSales,
		"total_volume":    stats.TotalVolume,
	})
}

// GET /listings - All active listings
func (a *APIServer) getListings(c *gin.Context) {
	limit, offset := parsePagination(c)

	listings, err := a.db.GetActiveListings(limit, offset)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	c.JSON(200, gin.H{
		"listings": listings,
		"count":    len(listings),
	})
}

// GET /listings/:mint - Specific listing
func (a *APIServer) getListing(c *gin.Context) {
	mint := c.Param("mint")

	listing, err := a.db.GetListingByMint(mint)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	if listing == nil {
		c.JSON(404, gin.H{"error": "listing not found"})
		return
	}

	c.JSON(200, listing)
}

// GET /nfts/:mint - Current listing plus sales history for a mint
func (a *APIServer) getNFT(c *gin.Context) {
	mint := c.Param("mint")

	listing, err := a.db.GetListingByMint(mint)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	limit, offset := parsePagination(c)
	sales, err := a.db.GetSalesByMint(mint, limit, offset)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	if listing == nil && len(sales) == 0 {
		c.JSON(404, gin.H{"error": "nft not found"})
		return
	}

	c.JSON(200, gin.H{
		"mint":        mint,
		"listing":     listing,
		"sales":       sales,
		"sales_count": len(sales),
		"is_listed":   listing != nil,
		"current_seller": func() any {
			if listing == nil {
				return nil
			}
			return listing.Seller
		}(),
	})
}

// GET /sellers/:seller/listings - Seller's active listings
func (a *APIServer) getSellerListings(c *gin.Context) {
	seller := c.Param("seller")
	limit, offset := parsePagination(c)

	listings, err := a.db.GetSellerListings(seller, limit, offset)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	c.JSON(200, gin.H{
		"seller":   seller,
		"listings": listings,
		"count":    len(listings),
	})
}

// GET /sales - Sales history
func (a *APIServer) getSalesHistory(c *gin.Context) {
	limit, offset := parsePagination(c)

	sales, err := a.db.GetSalesHistory(limit, offset)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	c.JSON(200, gin.H{
		"sales": sales,
		"count": len(sales),
	})
}

// GET /buyers/:buyer/purchases - Buyer's purchase history
func (a *APIServer) getBuyerPurchases(c *gin.Context) {
	buyer := c.Param("buyer")
	limit, offset := parsePagination(c)

	purchases, err := a.db.GetBuyerPurchases(buyer, limit, offset)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	c.JSON(200, gin.H{
		"buyer":     buyer,
		"purchases": purchases,
		"count":     len(purchases),
	})
}

// GET /sellers/:seller/sales - Seller's sales history
func (a *APIServer) getSellerSales(c *gin.Context) {
	seller := c.Param("seller")
	limit, offset := parsePagination(c)

	sales, err := a.db.GetSellerSales(seller, limit, offset)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	c.JSON(200, gin.H{
		"seller": seller,
		"sales":  sales,
		"count":  len(sales),
	})
}

// GET /portfolio/:wallet - Combined wallet portfolio overview
func (a *APIServer) getPortfolio(c *gin.Context) {
	wallet := c.Param("wallet")
	limit, offset := parsePagination(c)

	listings, err := a.db.GetSellerListings(wallet, limit, offset)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	purchases, err := a.db.GetBuyerPurchases(wallet, limit, offset)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	sales, err := a.db.GetSellerSales(wallet, limit, offset)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	var totalPurchased uint64
	for _, purchase := range purchases {
		totalPurchased += purchase.Price
	}

	var totalSold uint64
	for _, sale := range sales {
		totalSold += sale.Price
	}

	c.JSON(200, gin.H{
		"wallet":                wallet,
		"active_listings":       listings,
		"purchases":             purchases,
		"sales":                 sales,
		"active_listings_count": len(listings),
		"purchases_count":       len(purchases),
		"sales_count":           len(sales),
		"total_purchased":       totalPurchased,
		"total_sold":            totalSold,
	})
}

// parsePagination extracts limit and offset from query parameters
func parsePagination(c *gin.Context) (int, int) {
	limit := 50 // default
	offset := 0 // default

	if l := c.Query("limit"); l != "" {
		if val, err := strconv.Atoi(l); err == nil && val > 0 && val <= 500 {
			limit = val
		}
	}

	if o := c.Query("offset"); o != "" {
		if val, err := strconv.Atoi(o); err == nil && val >= 0 {
			offset = val
		}
	}

	return limit, offset
}
