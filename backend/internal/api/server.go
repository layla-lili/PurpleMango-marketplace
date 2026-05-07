package api

import (
	"backend/internal/indexer/models"
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

type APIServer struct {
	db            *models.Database
	router        *gin.Engine
	metadataMu    sync.RWMutex
	metadataBlobs map[string][]byte
}

func NewAPIServer(db *models.Database) *APIServer {
	gin.SetMode(gin.ReleaseMode)
	router := gin.New()
	router.Use(gin.Logger(), gin.Recovery())

	// Add CORS middleware
	router.Use(func(c *gin.Context) {
		c.Writer.Header().Set("Access-Control-Allow-Origin", "http://localhost:3000")
		c.Writer.Header().Set("Access-Control-Allow-Credentials", "true")
		c.Writer.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		c.Writer.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}

		c.Next()
	})

	api := &APIServer{
		db:            db,
		router:        router,
		metadataBlobs: map[string][]byte{},
	}

	// Register routes
	api.registerRoutes()

	return api
}

func (a *APIServer) registerRoutes() {
	// Health check
	a.router.GET("/health", a.health)
	a.router.GET("/ai/health", a.aiHealth)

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

	// AI mint helpers
	a.router.POST("/ai/generate-image", a.generateImage)
	a.router.POST("/ai/generate-metadata", a.generateMetadata)
	a.router.POST("/ai/store-metadata", a.storeMetadata)
	a.router.GET("/ai/metadata/:id", a.getStoredMetadata)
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

func (a *APIServer) aiHealth(c *gin.Context) {
	baseURL := ollamaBaseURL()
	model := ollamaModel()

	result := gin.H{}

	available := false
	client := &http.Client{Timeout: 3 * time.Second}
	req, err := http.NewRequest(http.MethodGet, strings.TrimRight(baseURL, "/")+"/api/tags", nil)
	if err == nil {
		resp, err := client.Do(req)
		if err == nil {
			_, _ = io.Copy(io.Discard, resp.Body)
			_ = resp.Body.Close()
			available = resp.StatusCode >= 200 && resp.StatusCode < 300
		}
	}

	result["ollama"] = gin.H{"available": available, "base_url": baseURL, "model": model}

	// Image generation template probe (best-effort)
	imgTemplate := os.Getenv("IMAGE_GENERATION_URL_TEMPLATE")
	if imgTemplate == "" {
		imgTemplate = "https://image.pollinations.ai/prompt/{prompt}"
	}

	resolved := strings.ReplaceAll(imgTemplate, "{prompt}", url.QueryEscape("test"))
	imgAvailable := false
	if u, err := url.Parse(resolved); err == nil {
		probeClient := &http.Client{Timeout: 3 * time.Second}
		// prefer HEAD
		if reqHead, err := http.NewRequest(http.MethodHead, u.String(), nil); err == nil {
			if resp, err := probeClient.Do(reqHead); err == nil {
				_ = resp.Body.Close()
				if resp.StatusCode >= 200 && resp.StatusCode < 400 {
					imgAvailable = true
				}
			}
		}
		if !imgAvailable {
			if resp, err := probeClient.Get(u.String()); err == nil {
				_ = resp.Body.Close()
				if resp.StatusCode >= 200 && resp.StatusCode < 400 {
					imgAvailable = true
				}
			}
		}
	}

	result["image_service"] = gin.H{"available": imgAvailable, "url_template": imgTemplate}

	c.JSON(200, result)
}

type generateImageRequest struct {
	Prompt string `json:"prompt"`
}

type generateMetadataRequest struct {
	Image  string `json:"image"`
	Prompt string `json:"prompt,omitempty"`
}

type storeMetadataRequest struct {
	Metadata map[string]any `json:"metadata"`
}

// NFT metadata response
type NFTMetadata struct {
	Mint        string                 `json:"mint"`
	Name        string                 `json:"name"`
	Symbol      string                 `json:"symbol"`
	Description string                 `json:"description"`
	Image       string                 `json:"image"`
	Creator     string                 `json:"creator"`
	Owner       string                 `json:"owner"`
	UtilityType string                 `json:"utilityType"`
	Attributes  map[string]interface{} `json:"attributes"`
	CreatedAt   string                 `json:"createdAt"`
	UpdatedAt   string                 `json:"updatedAt"`
}

// ListingResponse wraps a listing with NFT metadata
type ListingResponse struct {
	ID        uint          `json:"id"`
	Mint      string        `json:"mint"`
	Seller    string        `json:"seller"`
	Price     uint64        `json:"price"`
	Signature string        `json:"signature"`
	Active    bool          `json:"active"`
	CreatedAt string        `json:"createdAt"`
	UpdatedAt string        `json:"updatedAt"`
	NFT       *NFTMetadata  `json:"nft"`
}

func (a *APIServer) generateImage(c *gin.Context) {
	var req generateImageRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(400, gin.H{"error": "invalid request body"})
		return
	}

	req.Prompt = strings.TrimSpace(req.Prompt)
	if req.Prompt == "" {
		c.JSON(400, gin.H{"error": "prompt is required"})
		return
	}

	image, source, err := generateAIImage(req.Prompt)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	c.JSON(200, gin.H{
		"prompt": req.Prompt,
		"image":  image,
		"source": source,
	})
}

func (a *APIServer) generateMetadata(c *gin.Context) {
	var req generateMetadataRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(400, gin.H{"error": "invalid request body"})
		return
	}

	req.Image = strings.TrimSpace(req.Image)
	if req.Image == "" {
		c.JSON(400, gin.H{"error": "image is required"})
		return
	}

	metadata, source, err := generateAIMetadata(req.Image, req.Prompt)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	c.JSON(200, gin.H{
		"metadata": metadata,
		"source":   source,
	})
}

func (a *APIServer) storeMetadata(c *gin.Context) {
	var req storeMetadataRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(400, gin.H{"error": "invalid request body"})
		return
	}

	if len(req.Metadata) == 0 {
		c.JSON(400, gin.H{"error": "metadata is required"})
		return
	}

	body, err := json.Marshal(req.Metadata)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	id := fmt.Sprintf("meta-%d", time.Now().UnixNano())
	a.metadataMu.Lock()
	a.metadataBlobs[id] = body
	a.metadataMu.Unlock()

	c.JSON(200, gin.H{
		"id":  id,
		"uri": fmt.Sprintf("http://localhost:8080/ai/metadata/%s", id),
	})
}

func (a *APIServer) getStoredMetadata(c *gin.Context) {
	id := c.Param("id")
	a.metadataMu.RLock()
	body, ok := a.metadataBlobs[id]
	a.metadataMu.RUnlock()
	if !ok {
		c.JSON(404, gin.H{"error": "metadata not found"})
		return
	}

	c.Data(200, "application/json", body)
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

	// Enrich listings with NFT metadata
	enrichedListings := make([]ListingResponse, len(listings))
	for i, listing := range listings {
		enrichedListings[i] = a.enrichListing(listing)
	}

	c.JSON(200, gin.H{
		"listings": enrichedListings,
		"count":    len(enrichedListings),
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

	enrichedListing := a.enrichListing(*listing)
	c.JSON(200, enrichedListing)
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

	var enrichedListing *ListingResponse
	if listing != nil {
		e := a.enrichListing(*listing)
		enrichedListing = &e
	}

	c.JSON(200, gin.H{
		"mint":        mint,
		"listing":     enrichedListing,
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

	// Enrich listings with NFT metadata
	enrichedListings := make([]ListingResponse, len(listings))
	for i, listing := range listings {
		enrichedListings[i] = a.enrichListing(listing)
	}

	c.JSON(200, gin.H{
		"seller":   seller,
		"listings": enrichedListings,
		"count":    len(enrichedListings),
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

	// Enrich listings with NFT metadata
	enrichedListings := make([]ListingResponse, len(listings))
	for i, listing := range listings {
		enrichedListings[i] = a.enrichListing(listing)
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
		"active_listings":       enrichedListings,
		"purchases":             purchases,
		"sales":                 sales,
		"active_listings_count": len(enrichedListings),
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

func ollamaBaseURL() string {
	baseURL := os.Getenv("OLLAMA_BASE_URL")
	if baseURL == "" {
		return "http://127.0.0.1:11434"
	}
	return baseURL
}

func ollamaModel() string {
	model := os.Getenv("OLLAMA_MODEL")
	if model == "" {
		return "llama3.2"
	}
	return model
}

func generateAIImage(prompt string) (string, string, error) {
	if image, err := fetchGeneratedImage(prompt); err == nil && image != "" {
		return image, "image-service", nil
	}

	return svgDataURL(prompt), "fallback-svg", nil
}

func generateAIMetadata(image string, prompt string) (map[string]any, string, error) {
	baseURL := strings.TrimRight(ollamaBaseURL(), "/")
	model := ollamaModel()

	if prompt == "" {
		prompt = derivePromptFromImage(image)
	}

	if text, err := callOllamaGenerate(baseURL, model, fmt.Sprintf(
		"Generate a short NFT title and one-sentence description for this concept: %s. Return strict JSON with keys name, symbol, description, and optional attributes.", prompt,
	)); err == nil && text != "" {
		var parsed struct {
			Name        string           `json:"name"`
			Symbol      string           `json:"symbol"`
			Description string           `json:"description"`
			Attributes  []map[string]any `json:"attributes"`
		}
		cleaned := strings.TrimSpace(text)
		cleaned = strings.TrimPrefix(cleaned, "```json")
		cleaned = strings.TrimPrefix(cleaned, "```")
		cleaned = strings.TrimSuffix(cleaned, "```")
		cleaned = strings.TrimSpace(cleaned)
		if err := json.Unmarshal([]byte(cleaned), &parsed); err == nil {
			name := strings.TrimSpace(parsed.Name)
			if name == "" {
				name = fallbackName(prompt)
			}
			symbol := strings.TrimSpace(parsed.Symbol)
			if symbol == "" {
				symbol = fallbackSymbol(prompt)
			}
			description := strings.TrimSpace(parsed.Description)
			if description == "" {
				description = fallbackDescription(prompt)
			}
			attributes := []map[string]any{
				{"trait_type": "Prompt", "value": truncateForAttribute(prompt, 48)},
				{"trait_type": "Source", "value": "ollama"},
			}
			if len(parsed.Attributes) > 0 {
				attributes = parsed.Attributes
			}
			metadata := map[string]any{
				"name":        name,
				"symbol":      symbol,
				"description": description,
				"attributes":  attributes,
			}
			return metadata, "ollama-metadata", nil
		}

		metadata := map[string]any{
			"name":        fallbackName(prompt),
			"symbol":      fallbackSymbol(prompt),
			"description": text,
			"attributes": []map[string]any{
				{"trait_type": "Prompt", "value": truncateForAttribute(prompt, 48)},
				{"trait_type": "Source", "value": "ollama-text"},
			},
		}
		return metadata, "ollama-text-metadata", nil
	}

	metadata := map[string]any{
		"name":        fallbackName(prompt),
		"symbol":      fallbackSymbol(prompt),
		"description": fallbackDescription(prompt),
		"attributes": []map[string]string{
			{"trait_type": "Prompt", "value": truncateForAttribute(prompt, 48)},
			{"trait_type": "Source", "value": "fallback"},
		},
	}

	return metadata, "fallback-metadata", nil
}

func fetchGeneratedImage(prompt string) (string, error) {
	template := imageGenerationTemplate()
	resolved := strings.ReplaceAll(template, "{prompt}", url.PathEscape(prompt))

	req, err := http.NewRequest(http.MethodGet, resolved, nil)
	if err != nil {
		return "", err
	}

	client := &http.Client{Timeout: 20 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", fmt.Errorf("image service returned status %d", resp.StatusCode)
	}

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", err
	}

	contentType := resp.Header.Get("Content-Type")
	if contentType == "" {
		contentType = "image/png"
	} else if idx := strings.Index(contentType, ";"); idx >= 0 {
		contentType = contentType[:idx]
	}

	return fmt.Sprintf("data:%s;base64,%s", contentType, base64.StdEncoding.EncodeToString(body)), nil
}

func imageGenerationTemplate() string {
	template := strings.TrimSpace(os.Getenv("IMAGE_GENERATION_URL_TEMPLATE"))
	if template != "" {
		return template
	}

	return "https://image.pollinations.ai/prompt/{prompt}?width=1024&height=1024&nologo=true"
}

func callOllamaGenerate(baseURL, model, prompt string) (string, error) {
	body, err := json.Marshal(gin.H{
		"model":  model,
		"prompt": prompt,
		"stream": false,
	})
	if err != nil {
		return "", err
	}

	client := &http.Client{Timeout: 12 * time.Second}
	req, err := http.NewRequest(http.MethodPost, baseURL+"/api/generate", bytes.NewReader(body))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", fmt.Errorf("ollama returned status %d", resp.StatusCode)
	}

	var payload struct {
		Response string `json:"response"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return "", err
	}

	return strings.TrimSpace(payload.Response), nil
}

func svgDataURL(prompt string) string {
	text := truncateForAttribute(prompt, 56)
	markup := fmt.Sprintf(`
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%%" stop-color="#0F0A1A"/>
      <stop offset="50%%" stop-color="#7C3AED"/>
      <stop offset="100%%" stop-color="#F59E0B"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <circle cx="720" cy="300" r="210" fill="rgba(255,255,255,0.12)"/>
  <circle cx="300" cy="720" r="260" fill="rgba(255,255,255,0.08)"/>
  <text x="96" y="480" fill="white" font-family="Inter, Arial, sans-serif" font-size="54" font-weight="700">Purple Mango AI</text>
  <text x="96" y="560" fill="white" font-family="Inter, Arial, sans-serif" font-size="30">%s</text>
</svg>`, xmlEscape(text))

	return "data:image/svg+xml;base64," + base64.StdEncoding.EncodeToString([]byte(markup))
}

func fallbackName(prompt string) string {
	cleaned := strings.TrimSpace(prompt)
	if cleaned == "" {
		return "Purple Mango Mint"
	}
	parts := strings.Fields(cleaned)
	if len(parts) > 4 {
		parts = parts[:4]
	}
	return strings.Title(strings.ToLower(strings.Join(parts, " ")))
}

func fallbackSymbol(prompt string) string {
	parts := strings.Fields(strings.ToUpper(prompt))
	if len(parts) == 0 {
		return "PMGO"
	}
	if len(parts[0]) > 4 {
		return parts[0][:4]
	}
	return parts[0]
}

func fallbackDescription(prompt string) string {
	cleaned := strings.TrimSpace(prompt)
	if cleaned == "" {
		return "An AI-generated collectible from Purple Mango."
	}
	return fmt.Sprintf("AI-generated concept based on: %s.", cleaned)
}

func truncateForAttribute(value string, limit int) string {
	if len(value) <= limit {
		return value
	}
	return value[:limit-1] + "…"
}

func derivePromptFromImage(image string) string {
	if image == "" {
		return "Abstract Purple Mango NFT"
	}
	return "Concept art derived from the provided image"
}

func xmlEscape(value string) string {
	replacer := strings.NewReplacer(
		"&", "&amp;",
		"<", "&lt;",
		">", "&gt;",
		"\"", "&quot;",
		"'", "&apos;",
	)
	return replacer.Replace(value)
}

// enrichListing enhances a listing with NFT metadata
func (a *APIServer) enrichListing(listing models.NFTListing) ListingResponse {
	response := ListingResponse{
		ID:        listing.ID,
		Mint:      listing.Mint,
		Seller:    listing.Seller,
		Price:     listing.Price,
		Signature: listing.Signature,
		Active:    listing.Active,
		CreatedAt: listing.CreatedAt.Format(time.RFC3339),
		UpdatedAt: listing.UpdatedAt.Format(time.RFC3339),
	}

	// Create a basic NFT metadata response
	// In the future, this can fetch from Metaplex on-chain or from a stored metadata table
	response.NFT = &NFTMetadata{
		Mint:        listing.Mint,
		Name:        fmt.Sprintf("NFT %s", listing.Mint[:8]),
		Symbol:      "NFT",
		Description: "Unlisted NFT from Purple Mango Marketplace",
		Image:       fmt.Sprintf("https://via.placeholder.com/800x800/1A1030/7C3AED?text=%s", listing.Mint[:6]),
		Creator:     listing.Seller,
		Owner:       listing.Seller,
		UtilityType: "collectible",
		Attributes:  map[string]interface{}{},
		CreatedAt:   listing.CreatedAt.Format(time.RFC3339),
		UpdatedAt:   listing.UpdatedAt.Format(time.RFC3339),
	}

	return response
}
