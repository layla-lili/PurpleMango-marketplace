package api

import (
	"backend/internal/indexer/models"
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"io/ioutil"
	"mime/multipart"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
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
	metadataDir   string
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
		metadataDir:   metadataStoreDir(),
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
	ID        uint         `json:"id"`
	Mint      string       `json:"mint"`
	Seller    string       `json:"seller"`
	Price     uint64       `json:"price"`
	Signature string       `json:"signature"`
	Active    bool         `json:"active"`
	CreatedAt string       `json:"createdAt"`
	UpdatedAt string       `json:"updatedAt"`
	NFT       *NFTMetadata `json:"nft"`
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

	provider := metadataStorageProvider()
	ipfsAPI := strings.TrimSpace(os.Getenv("IPFS_API_URL"))
	ipfsToken := strings.TrimSpace(os.Getenv("IPFS_API_TOKEN"))
	pinataJWT := strings.TrimSpace(os.Getenv("PINATA_JWT"))

	if provider == "ipfs" && ipfsAPI == "" {
		c.JSON(400, gin.H{"error": "IPFS_API_URL is required when METADATA_STORAGE_PROVIDER=ipfs"})
		return
	}

	if provider == "pinata" && pinataJWT == "" {
		c.JSON(400, gin.H{"error": "PINATA_JWT is required when METADATA_STORAGE_PROVIDER=pinata"})
		return
	}

	body, err := json.Marshal(req.Metadata)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	id := fmt.Sprintf("meta-%d", time.Now().UnixNano())

	if provider == "pinata" || (provider == "auto" && pinataJWT != "") {
		uploadBody := body

		var metadataForUpload map[string]any
		if err := json.Unmarshal(body, &metadataForUpload); err == nil {
			if imageValue, ok := metadataForUpload["image"].(string); ok && strings.TrimSpace(imageValue) != "" {
				imageBytes, contentType, imageErr := fetchImageBytes(imageValue)
				if imageErr == nil {
					imageName := "image" + extensionForContentType(contentType)
					imageCID, imageUploadErr := uploadToPinata(pinataJWT, imageName, imageBytes)
					if imageUploadErr == nil {
						metadataForUpload["image"] = "ipfs://" + imageCID
					} else if provider == "pinata" {
						c.JSON(502, gin.H{"error": fmt.Sprintf("pinata image upload failed: %v", imageUploadErr)})
						return
					}
				} else if provider == "pinata" {
					c.JSON(502, gin.H{"error": fmt.Sprintf("pinata image fetch failed: %v", imageErr)})
					return
				}
			}

			if encoded, marshalErr := json.Marshal(metadataForUpload); marshalErr == nil {
				uploadBody = encoded
			} else if provider == "pinata" {
				c.JSON(500, gin.H{"error": marshalErr.Error()})
				return
			}
		}

		cid, uploadErr := uploadToPinata(pinataJWT, id+".json", uploadBody)
		if uploadErr == nil {
			c.JSON(200, gin.H{
				"id":          id,
				"uri":         "ipfs://" + cid,
				"gateway_url": ipfsGatewayURLForCID(cid),
				"storage":     "pinata",
			})
			return
		}

		if provider == "pinata" {
			c.JSON(502, gin.H{"error": fmt.Sprintf("pinata upload failed: %v", uploadErr)})
			return
		}
	}

	if provider == "ipfs" || (provider == "auto" && ipfsAPI != "") {
		uploadBody := body

		var metadataForUpload map[string]any
		if err := json.Unmarshal(body, &metadataForUpload); err == nil {
			if imageValue, ok := metadataForUpload["image"].(string); ok && strings.TrimSpace(imageValue) != "" {
				imageBytes, contentType, imageErr := fetchImageBytes(imageValue)
				if imageErr == nil {
					imageName := "image" + extensionForContentType(contentType)
					imageCID, imageUploadErr := uploadToIPFSAPI(ipfsAPI, ipfsToken, imageName, imageBytes)
					if imageUploadErr == nil {
						metadataForUpload["image"] = "ipfs://" + imageCID
					} else if provider == "ipfs" {
						c.JSON(502, gin.H{"error": fmt.Sprintf("ipfs image upload failed: %v", imageUploadErr)})
						return
					}
				} else if provider == "ipfs" {
					c.JSON(502, gin.H{"error": fmt.Sprintf("ipfs image fetch failed: %v", imageErr)})
					return
				}
			}

			if encoded, marshalErr := json.Marshal(metadataForUpload); marshalErr == nil {
				uploadBody = encoded
			} else if provider == "ipfs" {
				c.JSON(500, gin.H{"error": marshalErr.Error()})
				return
			}
		}

		cid, uploadErr := uploadToIPFSAPI(ipfsAPI, ipfsToken, id+".json", uploadBody)
		if uploadErr == nil {
			c.JSON(200, gin.H{
				"id":          id,
				"uri":         "ipfs://" + cid,
				"gateway_url": ipfsGatewayURLForCID(cid),
				"storage":     "ipfs",
			})
			return
		}

		if provider == "ipfs" {
			c.JSON(502, gin.H{"error": fmt.Sprintf("ipfs upload failed: %v", uploadErr)})
			return
		}
	}

	if err := os.MkdirAll(a.metadataDir, 0o755); err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	a.metadataMu.Lock()
	a.metadataBlobs[id] = body
	a.metadataMu.Unlock()

	if err := os.WriteFile(a.metadataFilePath(id), body, 0o644); err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	c.JSON(200, gin.H{
		"id":      id,
		"uri":     fmt.Sprintf("http://localhost:8080/ai/metadata/%s", id),
		"storage": "local",
	})
}

func uploadToPinata(jwt, filename string, data []byte) (string, error) {
	if strings.TrimSpace(jwt) == "" {
		return "", fmt.Errorf("empty pinata jwt")
	}

	endpoint := strings.TrimSpace(os.Getenv("PINATA_API_URL"))
	if endpoint == "" {
		endpoint = "https://api.pinata.cloud/pinning/pinFileToIPFS"
	}

	var b bytes.Buffer
	w := multipart.NewWriter(&b)
	fw, err := w.CreateFormFile("file", filename)
	if err != nil {
		return "", err
	}
	if _, err := fw.Write(data); err != nil {
		return "", err
	}
	if err := w.Close(); err != nil {
		return "", err
	}

	req, err := http.NewRequest(http.MethodPost, endpoint, &b)
	if err != nil {
		return "", err
	}
	req.Header.Set("Authorization", "Bearer "+jwt)
	req.Header.Set("Content-Type", w.FormDataContentType())

	client := &http.Client{Timeout: 60 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", err
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", fmt.Errorf("pinata upload failed: %d %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}

	var parsed struct {
		IpfsHash string `json:"IpfsHash"`
		Hash     string `json:"Hash"`
	}
	if err := json.Unmarshal(body, &parsed); err != nil {
		return "", err
	}
	if parsed.IpfsHash != "" {
		return parsed.IpfsHash, nil
	}
	if parsed.Hash != "" {
		return parsed.Hash, nil
	}

	return "", fmt.Errorf("pinata upload response missing cid")
}

func (a *APIServer) getStoredMetadata(c *gin.Context) {
	id := c.Param("id")
	a.metadataMu.RLock()
	body, ok := a.metadataBlobs[id]
	a.metadataMu.RUnlock()
	if !ok {
		if fileBody, err := os.ReadFile(a.metadataFilePath(id)); err == nil {
			a.metadataMu.Lock()
			a.metadataBlobs[id] = fileBody
			a.metadataMu.Unlock()
			body = fileBody
			ok = true
		}
	}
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

// fetchImageBytes handles data: URLs and remote HTTP(S) URLs, returning the bytes and content-type.
func fetchImageBytes(uri string) ([]byte, string, error) {
	if strings.HasPrefix(uri, "data:") {
		// data:[<mediatype>][;base64],<data>
		parts := strings.SplitN(uri, ",", 2)
		if len(parts) != 2 {
			return nil, "", fmt.Errorf("invalid data URI")
		}
		meta := parts[0]
		data := parts[1]
		contentType := "image/png"
		if idx := strings.Index(meta, ";"); idx >= 0 {
			contentType = meta[5:idx]
		} else if strings.HasPrefix(meta, "data:") {
			contentType = strings.TrimPrefix(meta, "data:")
		}
		decoded, err := base64.StdEncoding.DecodeString(data)
		if err != nil {
			return nil, "", err
		}
		return decoded, contentType, nil
	}

	// Remote URL
	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Get(uri)
	if err != nil {
		return nil, "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, "", fmt.Errorf("failed to fetch image: status %d", resp.StatusCode)
	}
	b, err := ioutil.ReadAll(resp.Body)
	if err != nil {
		return nil, "", err
	}
	return b, resp.Header.Get("Content-Type"), nil
}

// uploadToWeb3Storage uploads a single file (bytes) to web3.storage and returns the root CID.
func uploadToWeb3Storage(token, filename string, data []byte) (string, error) {
	var b bytes.Buffer
	w := multipart.NewWriter(&b)
	fw, err := w.CreateFormFile("file", filename)
	if err != nil {
		return "", err
	}
	if _, err := fw.Write(data); err != nil {
		return "", err
	}
	w.Close()

	req, err := http.NewRequest("POST", "https://api.web3.storage/upload", &b)
	if err != nil {
		return "", err
	}
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", w.FormDataContentType())

	client := &http.Client{Timeout: 60 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		body, _ := ioutil.ReadAll(resp.Body)
		return "", fmt.Errorf("web3.storage upload failed: %d %s", resp.StatusCode, string(body))
	}
	var parsed struct {
		Cid string `json:"cid"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return "", err
	}
	return parsed.Cid, nil
}

// uploadToIPFSAPI uploads bytes through an IPFS HTTP API endpoint (e.g. Kubo /api/v0/add)
// and returns the resulting CID.
func uploadToIPFSAPI(apiURL, token, filename string, data []byte) (string, error) {
	if strings.TrimSpace(apiURL) == "" {
		return "", fmt.Errorf("empty IPFS api url")
	}

	endpoint := strings.TrimRight(apiURL, "/")
	if !strings.Contains(endpoint, "/api/v0/add") {
		endpoint += "/api/v0/add?pin=true"
	}

	var b bytes.Buffer
	w := multipart.NewWriter(&b)
	fw, err := w.CreateFormFile("file", filename)
	if err != nil {
		return "", err
	}
	if _, err := fw.Write(data); err != nil {
		return "", err
	}
	if err := w.Close(); err != nil {
		return "", err
	}

	req, err := http.NewRequest(http.MethodPost, endpoint, &b)
	if err != nil {
		return "", err
	}
	if strings.TrimSpace(token) != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	req.Header.Set("Content-Type", w.FormDataContentType())

	client := &http.Client{Timeout: 60 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", err
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", fmt.Errorf("ipfs upload failed: %d %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}

	type ipfsAddResponse struct {
		Hash string `json:"Hash"`
		Cid  string `json:"cid"`
	}

	lines := strings.Split(string(body), "\n")
	for i := len(lines) - 1; i >= 0; i-- {
		line := strings.TrimSpace(lines[i])
		if line == "" {
			continue
		}
		var parsed ipfsAddResponse
		if err := json.Unmarshal([]byte(line), &parsed); err == nil {
			if parsed.Hash != "" {
				return parsed.Hash, nil
			}
			if parsed.Cid != "" {
				return parsed.Cid, nil
			}
		}
	}

	return "", fmt.Errorf("ipfs upload response missing cid/hash")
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

func metadataStoreDir() string {
	if dir := strings.TrimSpace(os.Getenv("METADATA_STORAGE_DIR")); dir != "" {
		return dir
	}
	return filepath.Join(".", "data", "metadata")
}

func metadataStorageProvider() string {
	provider := strings.ToLower(strings.TrimSpace(os.Getenv("METADATA_STORAGE_PROVIDER")))
	switch provider {
	case "", "auto", "local", "ipfs", "pinata":
		if provider == "" {
			return "auto"
		}
		return provider
	default:
		return "auto"
	}
}

func ipfsGatewayURLForCID(cid string) string {
	base := strings.TrimSpace(os.Getenv("IPFS_GATEWAY_BASE_URL"))
	if base == "" {
		base = "https://ipfs.io/ipfs"
	}
	return strings.TrimRight(base, "/") + "/" + cid
}

func extensionForContentType(contentType string) string {
	ct := strings.ToLower(strings.TrimSpace(contentType))
	switch {
	case strings.Contains(ct, "image/jpeg"):
		return ".jpg"
	case strings.Contains(ct, "image/webp"):
		return ".webp"
	case strings.Contains(ct, "image/gif"):
		return ".gif"
	case strings.Contains(ct, "image/svg"):
		return ".svg"
	default:
		return ".png"
	}
}

func (a *APIServer) metadataFilePath(id string) string {
	return filepath.Join(a.metadataDir, id+".json")
}
