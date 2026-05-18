package api

import (
	_ "backend/docs"
	"backend/internal/indexer/models"
	"bytes"
	"context"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"io"
	"io/ioutil"
	"math/rand"
	"mime/multipart"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gagliardetto/solana-go"
	"github.com/gagliardetto/solana-go/rpc"
	"github.com/gin-gonic/gin"
	swaggerFiles "github.com/swaggo/files"
	ginSwagger "github.com/swaggo/gin-swagger"
)

type APIServer struct {
	db            *models.Database
	router        *gin.Engine
	rpcURL        string
	metadataMu    sync.RWMutex
	metadataBlobs map[string][]byte
	metadataDir   string
}

func NewAPIServer(db *models.Database, rpcURL string) *APIServer {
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
		rpcURL:        rpcURL,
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
	a.router.GET("/swagger/*any", ginSwagger.WrapHandler(swaggerFiles.Handler))

	// Marketplace stats
	a.router.GET("/stats", a.getStats)
	a.router.GET("/admin/indexer-status", a.getIndexerStatus)

	// Listings endpoints
	a.router.GET("/listings", a.getListings)
	a.router.GET("/listings/:mint", a.getListing)
	a.router.GET("/nfts/:mint", a.getNFT)
	a.router.GET("/sellers/:seller/listings", a.getSellerListings)
	a.router.GET("/portfolio/:wallet", a.getPortfolio)

	// Sales history
	a.router.GET("/sales", a.getSalesHistory)
	a.router.GET("/events", a.getEvents)
	a.router.GET("/buyers/:buyer/purchases", a.getBuyerPurchases)
	a.router.GET("/sellers/:seller/sales", a.getSellerSales)

	// AI mint helpers
	a.router.POST("/ai/generate-image", a.generateImage)
	a.router.POST("/ai/generate-metadata", a.generateMetadata)
	a.router.POST("/ai/store-metadata", a.storeMetadata)
	a.router.POST("/ai/register-mint", a.registerMint)
	a.router.GET("/ai/mints/:mint", a.getMintRecord)
	a.router.GET("/ai/metadata/:id", a.getStoredMetadata)

	// Reconciliation & recovery (admin endpoints)
	a.router.POST("/admin/scan-recovery", a.scanRecovery)
	a.router.POST("/admin/sync", a.syncReconciliation)
	a.router.GET("/admin/reconcile-status", a.getReconcileStatus)
	a.router.POST("/admin/mark-reconciled", a.markReconciled)
	a.router.POST("/admin/complete-recovery", a.completeRecovery)
}

func (a *APIServer) Start(addr string) error {
	return a.router.Run(addr)
}

// Health check endpoint
// health godoc
// @Summary Health check
// @Tags system
// @Produce json
// @Success 200 {object} HealthResponse
// @Router /health [get]
func (a *APIServer) health(c *gin.Context) {
	c.JSON(200, gin.H{
		"status": "ok",
	})
}

// aiHealth godoc
// @Summary AI provider health
// @Tags ai
// @Produce json
// @Success 200 {object} AIHealthResponse
// @Router /ai/health [get]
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

	secondaryTemplate := imageGenerationSecondaryTemplate()
	secondaryProvider := imageGenerationSecondaryProvider()
	secondaryConfigured := secondaryTemplate != ""
	if secondaryProvider == "huggingface" {
		secondaryConfigured = strings.TrimSpace(os.Getenv("IMAGE_GENERATION_SECONDARY_API_KEY")) != "" || strings.TrimSpace(os.Getenv("HUGGINGFACE_API_KEY")) != ""
	}
	result["secondary_image_service"] = gin.H{
		"provider":     secondaryProvider,
		"configured":   secondaryConfigured,
		"url_template": secondaryTemplate,
	}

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

type registerMintRequest struct {
	MintAddress string `json:"mintAddress"`
	OwnerWallet string `json:"ownerWallet"`
	UtilityType string `json:"utilityType"`
	MetadataURI string `json:"metadataUri"`
	ImageURI    string `json:"imageUri"`
	MintTx      string `json:"mintTx"`
	Status      string `json:"status,omitempty"`
}

type imageGenerationResult struct {
	Image             string
	Source            string
	Warning           string
	RetryAfterSeconds int
}

type HealthResponse struct {
	Status string `json:"status"`
}

type AIServiceStatus struct {
	Available   bool   `json:"available"`
	BaseURL     string `json:"base_url,omitempty"`
	Model       string `json:"model,omitempty"`
	URLTemplate string `json:"url_template,omitempty"`
}

type AISecondaryServiceStatus struct {
	Provider    string `json:"provider"`
	Configured  bool   `json:"configured"`
	URLTemplate string `json:"url_template,omitempty"`
}

type AIHealthResponse struct {
	Ollama                AIServiceStatus          `json:"ollama"`
	ImageService          AIServiceStatus          `json:"image_service"`
	SecondaryImageService AISecondaryServiceStatus `json:"secondary_image_service"`
}

type ImageGenerationResponse struct {
	Prompt            string `json:"prompt"`
	Image             string `json:"image"`
	Source            string `json:"source"`
	Warning           string `json:"warning,omitempty"`
	RetryAfterSeconds int    `json:"retry_after_seconds,omitempty"`
}

type GenerateMetadataResponse struct {
	Metadata map[string]any `json:"metadata"`
	Source   string         `json:"source"`
}

type StoreMetadataResponse struct {
	ID         string `json:"id"`
	URI        string `json:"uri"`
	GatewayURL string `json:"gateway_url,omitempty"`
	Storage    string `json:"storage"`
}

type MintRegistryResponse struct {
	OK               bool   `json:"ok"`
	MintAddress      string `json:"mintAddress"`
	MetadataURI      string `json:"metadataUri"`
	MetadataCID      string `json:"metadataCid,omitempty"`
	ImageURI         string `json:"imageUri"`
	ImageCID         string `json:"imageCid,omitempty"`
	Status           string `json:"status"`
	Recoverability   string `json:"recoverability"`
	MetadataResolved bool   `json:"metadataResolved"`
	Message          string `json:"message"`
}

type GenericStatusResponse struct {
	Status  string `json:"status,omitempty"`
	Message string `json:"message,omitempty"`
}

type RecoveryScanResponse struct {
	Status       string   `json:"status"`
	ScannedCount int      `json:"scanned_count"`
	StaleCount   int      `json:"stale_count"`
	StaleMints   []string `json:"stale_mints"`
	Message      string   `json:"message"`
}

type SyncReconciliationResponse struct {
	Status          string   `json:"status"`
	StaleCount      int      `json:"stale_count"`
	MintsReconciled []string `json:"mints_reconciled"`
	Message         string   `json:"message"`
}

type ReconcileStatusResponse struct {
	Status           string              `json:"status"`
	NeedingReconcile int                 `json:"needing_reconcile"`
	Listings         []models.NFTListing `json:"listings"`
}

type MarkReconciledResponse struct {
	Status string `json:"status"`
	Mint   string `json:"mint"`
	Result string `json:"result"`
}

type CompleteRecoveryResponse struct {
	Status  string             `json:"status"`
	OldMint string             `json:"oldMint"`
	NewMint string             `json:"newMint"`
	MintTx  string             `json:"mintTx"`
	Listing *models.NFTListing `json:"listing,omitempty"`
	Message string             `json:"message"`
}

type StatsResponse struct {
	ActiveListings int64  `json:"active_listings"`
	TotalSales     int64  `json:"total_sales"`
	TotalVolume    uint64 `json:"total_volume"`
}

type ListResponse struct {
	Count    int               `json:"count"`
	Total    int               `json:"total,omitempty"`
	Listings []ListingResponse `json:"listings,omitempty"`
}

type SalesResponse struct {
	Sales []models.NFTSale `json:"sales"`
	Count int              `json:"count"`
}

type NFTOverviewResponse struct {
	Mint          string           `json:"mint"`
	Listing       *ListingResponse `json:"listing,omitempty"`
	Sales         []models.NFTSale `json:"sales,omitempty"`
	SalesCount    int              `json:"sales_count"`
	IsListed      bool             `json:"is_listed"`
	CurrentSeller any              `json:"current_seller,omitempty"`
}

type PortfolioResponse struct {
	Wallet              string            `json:"wallet"`
	ActiveListings      []ListingResponse `json:"active_listings"`
	Purchases           []models.NFTSale  `json:"purchases"`
	Sales               []models.NFTSale  `json:"sales"`
	ActiveListingsCount int               `json:"active_listings_count"`
	PurchasesCount      int               `json:"purchases_count"`
	SalesCount          int               `json:"sales_count"`
	TotalPurchased      uint64            `json:"total_purchased"`
	TotalSold           uint64            `json:"total_sold"`
}

type imageServiceError struct {
	StatusCode int
	Provider   string
	Body       string
}

func (e *imageServiceError) Error() string {
	if e == nil {
		return "image service error"
	}
	if e.Body != "" {
		return fmt.Sprintf("%s returned status %d: %s", e.Provider, e.StatusCode, e.Body)
	}
	return fmt.Sprintf("%s returned status %d", e.Provider, e.StatusCode)
}

// NFT metadata response
type NFTMetadata struct {
	Mint               string                 `json:"mint"`
	Name               string                 `json:"name"`
	Symbol             string                 `json:"symbol"`
	Description        string                 `json:"description"`
	Image              string                 `json:"image"`
	Creator            string                 `json:"creator"`
	Owner              string                 `json:"owner"`
	UtilityType        string                 `json:"utilityType"`
	Attributes         map[string]interface{} `json:"attributes"`
	RoyaltyBasisPoints *uint16                `json:"royaltyBasisPoints,omitempty"`
	CreatedAt          string                 `json:"createdAt"`
	UpdatedAt          string                 `json:"updatedAt"`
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

// SaleResponse wraps a sale with NFT metadata
type SaleResponse struct {
	ID        uint         `json:"id"`
	Mint      string       `json:"mint"`
	Seller    string       `json:"seller"`
	Buyer     string       `json:"buyer"`
	Price     uint64       `json:"price"`
	Signature string       `json:"signature"`
	CreatedAt string       `json:"createdAt"`
	NFT       *NFTMetadata `json:"nft"`
}

// generateImage godoc
// @Summary Generate image from prompt
// @Tags ai
// @Accept json
// @Produce json
// @Param request body generateImageRequest true "Image prompt"
// @Success 200 {object} ImageGenerationResponse
// @Failure 400 {object} GenericStatusResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /ai/generate-image [post]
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

	result, err := generateAIImage(req.Prompt)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	fmt.Printf("[ai-image] final source=%s warning=%t retry_after=%d prompt=%q ip=%s\n",
		result.Source,
		result.Warning != "",
		result.RetryAfterSeconds,
		summarizePromptForLog(req.Prompt),
		c.ClientIP(),
	)

	payload := gin.H{
		"prompt": req.Prompt,
		"image":  result.Image,
		"source": result.Source,
	}

	if result.Warning != "" {
		payload["warning"] = result.Warning
	}
	if result.RetryAfterSeconds > 0 {
		payload["retry_after_seconds"] = result.RetryAfterSeconds
	}

	c.JSON(200, payload)
}

// generateMetadata godoc
// @Summary Generate metadata from image
// @Tags ai
// @Accept json
// @Produce json
// @Param request body generateMetadataRequest true "Image and prompt"
// @Success 200 {object} GenerateMetadataResponse
// @Failure 400 {object} GenericStatusResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /ai/generate-metadata [post]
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

// storeMetadata godoc
// @Summary Store NFT metadata
// @Tags ai
// @Accept json
// @Produce json
// @Param request body storeMetadataRequest true "Metadata payload"
// @Success 200 {object} StoreMetadataResponse
// @Failure 400 {object} GenericStatusResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /ai/store-metadata [post]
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

// getStoredMetadata godoc
// @Summary Get stored metadata blob
// @Tags ai
// @Produce json
// @Param id path string true "Metadata ID"
// @Success 200 {string} string
// @Failure 404 {object} GenericStatusResponse
// @Router /ai/metadata/{id} [get]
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

// registerMint godoc
// @Summary Register minted NFT record
// @Tags ai
// @Accept json
// @Produce json
// @Param request body registerMintRequest true "Mint registry payload"
// @Success 200 {object} MintRegistryResponse
// @Failure 400 {object} GenericStatusResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /ai/register-mint [post]
func (a *APIServer) registerMint(c *gin.Context) {
	var req registerMintRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(400, gin.H{"error": "invalid request body"})
		return
	}

	req.MintAddress = strings.TrimSpace(req.MintAddress)
	req.OwnerWallet = strings.TrimSpace(req.OwnerWallet)
	req.UtilityType = strings.TrimSpace(req.UtilityType)
	req.MetadataURI = strings.TrimSpace(req.MetadataURI)
	req.ImageURI = strings.TrimSpace(req.ImageURI)
	req.MintTx = strings.TrimSpace(req.MintTx)
	req.Status = strings.TrimSpace(req.Status)

	if req.MintAddress == "" {
		c.JSON(400, gin.H{"error": "mintAddress is required"})
		return
	}

	if req.Status == "" {
		req.Status = "minted"
	}

	if req.MetadataURI == "" || req.ImageURI == "" {
		ctx, cancel := context.WithTimeout(c.Request.Context(), 5*time.Second)
		defer cancel()

		if metadata, err := a.getMetaplexMetadata(ctx, req.MintAddress); err == nil && metadata != nil {
			if req.MetadataURI == "" {
				req.MetadataURI = strings.TrimSpace(metadata.Data.URI)
			}

			if req.ImageURI == "" && req.MetadataURI != "" {
				if offChainMeta, err := a.fetchOffChainMetadata(req.MetadataURI); err == nil && offChainMeta != nil {
					req.ImageURI = strings.TrimSpace(offChainMeta.Image)
					if req.ImageURI == "" && len(offChainMeta.Properties) > 0 {
						if files, ok := offChainMeta.Properties["files"].([]interface{}); ok && len(files) > 0 {
							if file, ok := files[0].(map[string]interface{}); ok {
								if uri, ok := file["uri"].(string); ok {
									req.ImageURI = strings.TrimSpace(uri)
								}
							}
						}
					}
				}
			}
		}
	}

	record := models.MintRegistry{
		MintAddress:   req.MintAddress,
		OwnerWallet:   req.OwnerWallet,
		UtilityType:   req.UtilityType,
		MetadataURI:   req.MetadataURI,
		MetadataCID:   cidFromURI(req.MetadataURI),
		ImageURI:      req.ImageURI,
		ImageCID:      cidFromURI(req.ImageURI),
		MintTx:        req.MintTx,
		Status:        req.Status,
		RecoveryNotes: "Pinned metadata/image can be reused for remint on validator resets.",
	}

	if err := a.db.UpsertMintRegistry(record); err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	c.JSON(200, gin.H{
		"ok":               true,
		"mintAddress":      record.MintAddress,
		"metadataUri":      record.MetadataURI,
		"metadataCid":      record.MetadataCID,
		"imageUri":         record.ImageURI,
		"imageCid":         record.ImageCID,
		"status":           record.Status,
		"recoverability":   "durable-off-chain",
		"metadataResolved": record.MetadataURI != "",
		"message":          "NFT registered successfully.",
	})
}

// getMintRecord godoc
// @Summary Get mint registry record
// @Tags ai
// @Produce json
// @Param mint path string true "Mint address"
// @Success 200 {object} models.MintRegistry
// @Failure 404 {object} GenericStatusResponse
// @Router /ai/mints/{mint} [get]
func (a *APIServer) getMintRecord(c *gin.Context) {
	mint := strings.TrimSpace(c.Param("mint"))
	if mint == "" {
		c.JSON(400, gin.H{"error": "mint is required"})
		return
	}

	record, err := a.db.GetMintRegistry(mint)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}
	if record == nil {
		c.JSON(404, gin.H{"error": "mint record not found"})
		return
	}

	c.JSON(200, record)
}

// AdminSyncRequest represents a reconciliation sync request
type AdminSyncRequest struct {
	StaleMints []string `json:"staleMints"` // list of mint addresses to mark as stale
}

type AdminCompleteRecoveryRequest struct {
	OldMint     string `json:"oldMint"`
	NewMint     string `json:"newMint"`
	MintTx      string `json:"mintTx"`
	OwnerWallet string `json:"ownerWallet,omitempty"`
}

// AdminMarkReconciledRequest marks a mint as reconciled (reminted/recovered)
type AdminMarkReconciledRequest struct {
	Mint string `json:"mint"` // original stale mint address
}

type IndexerStatusResponse struct {
	Status        string `json:"status"`
	Health        string `json:"health"`
	LastSlot      uint64 `json:"last_slot"`
	LastSignature string `json:"last_signature"`
	TotalEvents   int64  `json:"total_events"`
	LastUpdatedAt string `json:"last_updated_at"`
}

type EventLogResponse struct {
	ID        uint                   `json:"id"`
	EventName string                 `json:"eventName"`
	Signature string                 `json:"signature"`
	Slot      uint64                 `json:"slot"`
	Data      map[string]interface{} `json:"data"`
	CreatedAt string                 `json:"createdAt"`
}

type EventsResponse struct {
	Events []EventLogResponse `json:"events"`
	Count  int                `json:"count"`
}

// scanRecovery godoc
// @Summary Scan for stale listings
// @Tags admin
// @Produce json
// @Success 200 {object} RecoveryScanResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /admin/scan-recovery [post]
func (a *APIServer) scanRecovery(c *gin.Context) {
	listings, err := a.db.GetActiveListings(10000, 0)
	if err != nil {
		c.JSON(500, gin.H{"error": fmt.Sprintf("failed to fetch active listings: %v", err)})
		return
	}

	staleMints := make([]string, 0)
	checked := 0
	for _, listing := range listings {
		mint := strings.TrimSpace(listing.Mint)
		if mint == "" {
			continue
		}
		checked++

		exists, err := mintExistsOnChain(c.Request.Context(), a.rpcURL, mint)
		if err != nil {
			c.JSON(500, gin.H{"error": fmt.Sprintf("failed to inspect mint %s: %v", mint, err)})
			return
		}
		if !exists {
			staleMints = append(staleMints, mint)
		}
	}

	if len(staleMints) > 0 {
		if err := a.db.MarkListingsAsStale(staleMints); err != nil {
			c.JSON(500, gin.H{"error": fmt.Sprintf("failed to mark stale listings: %v", err)})
			return
		}
	}

	c.JSON(200, gin.H{
		"status":        "ok",
		"scanned_count": checked,
		"stale_count":   len(staleMints),
		"stale_mints":   staleMints,
		"message":       "chain scan complete",
	})
}

func mintExistsOnChain(ctx context.Context, rpcURL, mint string) (bool, error) {
	rpcURL = strings.TrimSpace(rpcURL)
	if rpcURL == "" {
		rpcURL = "http://127.0.0.1:8899"
	}

	reqBody := map[string]any{
		"jsonrpc": "2.0",
		"id":      1,
		"method":  "getAccountInfo",
		"params": []any{
			mint,
			map[string]any{"encoding": "base64"},
		},
	}

	payload, err := json.Marshal(reqBody)
	if err != nil {
		return false, err
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, rpcURL, bytes.NewReader(payload))
	if err != nil {
		return false, err
	}
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 5 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return false, err
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		body, _ := io.ReadAll(resp.Body)
		return false, fmt.Errorf("rpc returned %s: %s", resp.Status, strings.TrimSpace(string(body)))
	}

	var decoded struct {
		Result struct {
			Value *json.RawMessage `json:"value"`
		} `json:"result"`
		Error *struct {
			Message string `json:"message"`
		} `json:"error"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&decoded); err != nil {
		return false, err
	}
	if decoded.Error != nil {
		return false, fmt.Errorf("%s", decoded.Error.Message)
	}

	return decoded.Result.Value != nil && string(*decoded.Result.Value) != "null", nil
}

// completeRecovery godoc
// @Summary Complete recovery remap
// @Tags admin
// @Accept json
// @Produce json
// @Param request body AdminCompleteRecoveryRequest true "Recovery mapping"
// @Success 200 {object} CompleteRecoveryResponse
// @Failure 400 {object} GenericStatusResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /admin/complete-recovery [post]
func (a *APIServer) completeRecovery(c *gin.Context) {
	var req AdminCompleteRecoveryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(400, gin.H{"error": "invalid request body"})
		return
	}

	oldMint := strings.TrimSpace(req.OldMint)
	newMint := strings.TrimSpace(req.NewMint)
	mintTx := strings.TrimSpace(req.MintTx)
	if oldMint == "" || newMint == "" || mintTx == "" {
		c.JSON(400, gin.H{"error": "oldMint, newMint, and mintTx are required"})
		return
	}

	listing, err := a.db.RemapListingMint(oldMint, newMint, mintTx)
	if err != nil {
		c.JSON(500, gin.H{"error": fmt.Sprintf("failed to remap listing: %v", err)})
		return
	}

	oldRecord, err := a.db.GetMintRegistry(oldMint)
	if err != nil {
		c.JSON(500, gin.H{"error": fmt.Sprintf("failed to load mint registry: %v", err)})
		return
	}
	if oldRecord != nil {
		remintedAt := time.Now().UTC()
		newRecord := *oldRecord
		newRecord.MintAddress = newMint
		if strings.TrimSpace(req.OwnerWallet) != "" {
			newRecord.OwnerWallet = strings.TrimSpace(req.OwnerWallet)
		}
		newRecord.MintTx = mintTx
		newRecord.Status = "reminted"
		newRecord.RecoveryNotes = fmt.Sprintf("Reminted from %s", oldMint)
		newRecord.LastMintedAt = &remintedAt
		newRecord.LastSyncedAt = &remintedAt
		if err := a.db.UpsertMintRegistry(newRecord); err != nil {
			c.JSON(500, gin.H{"error": fmt.Sprintf("failed to store remint registry entry: %v", err)})
			return
		}

		updatedOld := *oldRecord
		updatedOld.Status = "replaced"
		updatedOld.RecoveryNotes = fmt.Sprintf("Remapped to %s", newMint)
		updatedOld.LastSyncedAt = &remintedAt
		if err := a.db.UpsertMintRegistry(updatedOld); err != nil {
			c.JSON(500, gin.H{"error": fmt.Sprintf("failed to update original mint registry: %v", err)})
			return
		}
	}

	c.JSON(200, gin.H{
		"status":  "ok",
		"oldMint": oldMint,
		"newMint": newMint,
		"mintTx":  mintTx,
		"listing": listing,
		"message": "recovery completed and listing remapped",
	})
}

// syncReconciliation marks listings as stale if their on-chain mints no longer exist.
// This is called after chain resets to reconcile the DB with chain state.
// syncReconciliation godoc
// @Summary Sync reconciliation status
// @Tags admin
// @Accept json
// @Produce json
// @Param request body AdminSyncRequest true "Stale mint list"
// @Success 200 {object} SyncReconciliationResponse
// @Failure 400 {object} GenericStatusResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /admin/sync [post]
func (a *APIServer) syncReconciliation(c *gin.Context) {
	var req AdminSyncRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(400, gin.H{"error": "invalid request body"})
		return
	}

	if len(req.StaleMints) == 0 {
		c.JSON(200, gin.H{
			"status":           "ok",
			"stale_count":      0,
			"reconciled_count": 0,
			"message":          "no mints to reconcile",
		})
		return
	}

	// Mark all provided mints as stale
	if err := a.db.MarkListingsAsStale(req.StaleMints); err != nil {
		c.JSON(500, gin.H{"error": fmt.Sprintf("failed to mark listings as stale: %v", err)})
		return
	}

	c.JSON(200, gin.H{
		"status":           "ok",
		"stale_count":      len(req.StaleMints),
		"mints_reconciled": req.StaleMints,
		"message":          "listings marked as stale/orphaned and flagged for recovery",
	})
}

// getReconcileStatus returns all listings currently needing reconciliation.
// getReconcileStatus godoc
// @Summary Get reconcile status
// @Tags admin
// @Produce json
// @Success 200 {object} ReconcileStatusResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /admin/reconcile-status [get]
func (a *APIServer) getReconcileStatus(c *gin.Context) {
	listings, err := a.db.GetListingsNeedingReconcile()
	if err != nil {
		c.JSON(500, gin.H{"error": fmt.Sprintf("failed to fetch reconcile status: %v", err)})
		return
	}

	resp := gin.H{
		"status":            "ok",
		"needing_reconcile": len(listings),
		"listings":          listings,
	}

	c.JSON(200, resp)
}

// markReconciled marks a specific listing as reconciled (reminted to new address).
// markReconciled godoc
// @Summary Mark listing reconciled
// @Tags admin
// @Accept json
// @Produce json
// @Param request body AdminMarkReconciledRequest true "Mint to mark reconciled"
// @Success 200 {object} MarkReconciledResponse
// @Failure 400 {object} GenericStatusResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /admin/mark-reconciled [post]
func (a *APIServer) markReconciled(c *gin.Context) {
	var req AdminMarkReconciledRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(400, gin.H{"error": "invalid request body"})
		return
	}

	mint := strings.TrimSpace(req.Mint)
	if mint == "" {
		c.JSON(400, gin.H{"error": "mint is required"})
		return
	}

	if err := a.db.MarkListingReconciled(mint); err != nil {
		c.JSON(500, gin.H{"error": fmt.Sprintf("failed to mark reconciled: %v", err)})
		return
	}

	c.JSON(200, gin.H{
		"status": "ok",
		"mint":   mint,
		"result": "listing marked as reconciled and active",
	})
}

// getIndexerStatus godoc
// @Summary Indexer status
// @Tags admin
// @Produce json
// @Success 200 {object} IndexerStatusResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /admin/indexer-status [get]
func (a *APIServer) getIndexerStatus(c *gin.Context) {
	conn := a.db.GetConn()
	if conn == nil {
		c.JSON(200, IndexerStatusResponse{
			Status:        "ok",
			Health:        "offline",
			LastSlot:      0,
			LastSignature: "",
			TotalEvents:   0,
			LastUpdatedAt: "",
		})
		return
	}

	var checkpoint models.CheckpointData
	if err := conn.Model(&models.CheckpointData{}).Order("last_updated_at DESC").First(&checkpoint).Error; err != nil {
		if strings.Contains(strings.ToLower(err.Error()), "record not found") {
			c.JSON(200, IndexerStatusResponse{
				Status:        "ok",
				Health:        "idle",
				LastSlot:      0,
				LastSignature: "",
				TotalEvents:   0,
				LastUpdatedAt: "",
			})
			return
		}
		c.JSON(500, gin.H{"error": fmt.Sprintf("failed to fetch indexer status: %v", err)})
		return
	}

	health := "healthy"
	if time.Since(checkpoint.LastUpdatedAt) > 2*time.Minute {
		health = "stale"
	}

	c.JSON(200, IndexerStatusResponse{
		Status:        "ok",
		Health:        health,
		LastSlot:      checkpoint.LastSlot,
		LastSignature: checkpoint.LastSignature,
		TotalEvents:   checkpoint.TotalEvents,
		LastUpdatedAt: checkpoint.LastUpdatedAt.Format(time.RFC3339),
	})
}

// GET /stats - Marketplace statistics
// getStats godoc
// @Summary Marketplace stats
// @Tags marketplace
// @Produce json
// @Success 200 {object} StatsResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /stats [get]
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
// getListings godoc
// @Summary List active listings
// @Tags listings
// @Produce json
// @Param limit query int false "Limit"
// @Param offset query int false "Offset"
// @Param type query string false "Utility type"
// @Param sort query string false "Sort mode"
// @Success 200 {object} ListResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /listings [get]
func (a *APIServer) getListings(c *gin.Context) {
	limit, offset := parsePagination(c)
	utilityType := strings.ToLower(strings.TrimSpace(c.Query("type")))
	sortMode := strings.ToLower(strings.TrimSpace(c.Query("sort")))
	if sortMode == "" {
		sortMode = "recent"
	}

	listings, err := a.db.GetAllActiveListings()
	if err != nil {
		c.JSON(500, gin.H{"error": fmt.Sprintf("failed to fetch active listings: %v", err)})
		return
	}

	// Enrich listings with NFT metadata, but protect each enrichment so a
	// single bad listing doesn't take the whole endpoint down.
	enrichedListings := make([]ListingResponse, 0, len(listings))
	for _, listing := range listings {
		// Per-listing protection: recover from panics and enforce a timeout
		func(l models.NFTListing) {
			defer func() {
				if r := recover(); r != nil {
					fmt.Printf("enrichListing panic for mint %s: %v\n", l.Mint, r)
				}
			}()

			ch := make(chan ListingResponse, 1)
			go func() { ch <- a.enrichListing(l) }()

			select {
			case res := <-ch:
				enrichedListings = append(enrichedListings, res)
			case <-time.After(6 * time.Second):
				fmt.Printf("enrichListing timeout for mint %s\n", l.Mint)
			}
		}(listing)
	}

	filteredListings := make([]ListingResponse, 0, len(enrichedListings))
	for _, listing := range enrichedListings {
		listingType := strings.ToLower(strings.TrimSpace(listing.NFT.UtilityType))
		if utilityType != "" && utilityType != "all" && listingType != utilityType {
			continue
		}
		filteredListings = append(filteredListings, listing)
	}

	switch sortMode {
	case "price_asc":
		sort.SliceStable(filteredListings, func(i, j int) bool {
			if filteredListings[i].Price == filteredListings[j].Price {
				return filteredListings[i].CreatedAt > filteredListings[j].CreatedAt
			}
			return filteredListings[i].Price < filteredListings[j].Price
		})
	case "price_desc":
		sort.SliceStable(filteredListings, func(i, j int) bool {
			if filteredListings[i].Price == filteredListings[j].Price {
				return filteredListings[i].CreatedAt > filteredListings[j].CreatedAt
			}
			return filteredListings[i].Price > filteredListings[j].Price
		})
	default:
		sort.SliceStable(filteredListings, func(i, j int) bool {
			return filteredListings[i].CreatedAt > filteredListings[j].CreatedAt
		})
	}

	total := len(filteredListings)
	start := offset
	if start > total {
		start = total
	}
	end := start + limit
	if end > total {
		end = total
	}
	pagedListings := filteredListings[start:end]

	c.JSON(200, gin.H{
		"listings": pagedListings,
		"count":    len(pagedListings),
		"total":    total,
	})
}

// GET /listings/:mint - Specific listing
// getListing godoc
// @Summary Get listing by mint
// @Tags listings
// @Produce json
// @Param mint path string true "Mint address"
// @Success 200 {object} ListingResponse
// @Failure 404 {object} GenericStatusResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /listings/{mint} [get]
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

	// Protect enrichment with recover and timeout so a bad metadata lookup
	// doesn't cause a 500 response.
	done := make(chan ListingResponse, 1)
	go func() {
		defer func() {
			if r := recover(); r != nil {
				fmt.Printf("enrichListing panic for mint %s: %v\n", listing.Mint, r)
			}
		}()
		done <- a.enrichListing(*listing)
	}()

	select {
	case enrichedListing := <-done:
		c.JSON(200, enrichedListing)
	case <-time.After(6 * time.Second):
		fmt.Printf("enrichListing timeout for mint %s\n", listing.Mint)
		c.JSON(200, listing) // return raw DB listing as a fallback
	}
}

// GET /nfts/:mint - Current listing plus sales history for a mint
// getNFT godoc
// @Summary Get NFT overview
// @Tags nfts
// @Produce json
// @Param mint path string true "Mint address"
// @Success 200 {object} NFTOverviewResponse
// @Failure 404 {object} GenericStatusResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /nfts/{mint} [get]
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
// getSellerListings godoc
// @Summary Seller active listings
// @Tags listings
// @Produce json
// @Param seller path string true "Seller wallet"
// @Success 200 {object} ListResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /sellers/{seller}/listings [get]
func (a *APIServer) getSellerListings(c *gin.Context) {
	seller := c.Param("seller")
	limit, offset := parsePagination(c)

	listings, err := a.db.GetSellerListings(seller, limit, offset)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	// Enrich listings with NFT metadata, recovering per-listing to avoid
	// failing the whole response when enrichment fails.
	enrichedListings := make([]ListingResponse, 0, len(listings))
	for _, listing := range listings {
		func(l models.NFTListing) {
			defer func() {
				if r := recover(); r != nil {
					fmt.Printf("enrichListing panic for seller %s mint %s: %v\n", seller, l.Mint, r)
				}
			}()

			ch := make(chan ListingResponse, 1)
			go func() { ch <- a.enrichListing(l) }()

			select {
			case res := <-ch:
				enrichedListings = append(enrichedListings, res)
			case <-time.After(6 * time.Second):
				fmt.Printf("enrichListing timeout for seller %s mint %s\n", seller, l.Mint)
			}
		}(listing)
	}

	c.JSON(200, gin.H{
		"seller":   seller,
		"listings": enrichedListings,
		"count":    len(enrichedListings),
	})
}

// GET /sales - Sales history
// getSalesHistory godoc
// @Summary Sales history
// @Tags sales
// @Produce json
// @Param limit query int false "Limit"
// @Param offset query int false "Offset"
// @Success 200 {object} SalesResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /sales [get]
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

// GET /events - raw indexed event logs (listed/sold/cancelled/minted)
// getEvents godoc
// @Summary Indexed event logs
// @Tags events
// @Produce json
// @Param event_name query string false "Event name"
// @Param limit query int false "Limit"
// @Param offset query int false "Offset"
// @Success 200 {object} EventsResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /events [get]
func (a *APIServer) getEvents(c *gin.Context) {
	limit, offset := parsePagination(c)
	eventName := strings.TrimSpace(c.Query("event_name"))
	if eventName == "" {
		eventName = strings.TrimSpace(c.Query("event_type"))
	}

	events, err := a.db.GetEventLogs(eventName, limit, offset)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}

	resp := make([]EventLogResponse, 0, len(events))
	for _, event := range events {
		resp = append(resp, EventLogResponse{
			ID:        event.ID,
			EventName: event.EventName,
			Signature: event.Signature,
			Slot:      event.Slot,
			Data:      map[string]interface{}(event.Data),
			CreatedAt: event.CreatedAt.Format(time.RFC3339),
		})
	}

	c.JSON(200, gin.H{
		"events": resp,
		"count":  len(resp),
	})
}

// GET /buyers/:buyer/purchases - Buyer's purchase history
// getBuyerPurchases godoc
// @Summary Buyer purchase history
// @Tags sales
// @Produce json
// @Param buyer path string true "Buyer wallet"
// @Success 200 {object} SalesResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /buyers/{buyer}/purchases [get]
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
// getSellerSales godoc
// @Summary Seller sales history
// @Tags sales
// @Produce json
// @Param seller path string true "Seller wallet"
// @Success 200 {object} SalesResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /sellers/{seller}/sales [get]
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
// getPortfolio godoc
// @Summary Wallet portfolio overview
// @Tags portfolio
// @Produce json
// @Param wallet path string true "Wallet address"
// @Success 200 {object} PortfolioResponse
// @Failure 500 {object} GenericStatusResponse
// @Router /portfolio/{wallet} [get]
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

	// Enrich listings with NFT metadata, but keep the endpoint resilient.
	enrichedListings := make([]ListingResponse, 0, len(listings))
	for _, listing := range listings {
		func(l models.NFTListing) {
			defer func() {
				if r := recover(); r != nil {
					fmt.Printf("enrichListing panic for wallet %s mint %s: %v\n", wallet, l.Mint, r)
				}
			}()

			ch := make(chan ListingResponse, 1)
			go func() { ch <- a.enrichListing(l) }()

			select {
			case res := <-ch:
				enrichedListings = append(enrichedListings, res)
			case <-time.After(6 * time.Second):
				fmt.Printf("enrichListing timeout for wallet %s mint %s\n", wallet, l.Mint)
			}
		}(listing)
	}

	// Enrich purchases with NFT metadata from MintRegistry
	enrichedPurchases := make([]SaleResponse, 0, len(purchases))
	for _, sale := range purchases {
		enrichedPurchases = append(enrichedPurchases, a.enrichSale(sale))
	}

	// Enrich sales with NFT metadata from MintRegistry
	enrichedSales := make([]SaleResponse, 0, len(sales))
	for _, sale := range sales {
		enrichedSales = append(enrichedSales, a.enrichSale(sale))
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
		"purchases":             enrichedPurchases,
		"sales":                 enrichedSales,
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

func generateAIImage(prompt string) (imageGenerationResult, error) {
	const pollinationsAttempts = 3
	const secondaryAttempts = 2
	start := time.Now()

	fmt.Printf("[ai-image] request received prompt=%q\n", summarizePromptForLog(prompt))

	var primaryErr error
	var secondaryErr error

	// Try Pollinations with enhanced prompt and retry for transient failures.
	enhanced := enhancePrompt(prompt)
	if image, err := fetchGeneratedImageWithRetry(imageGenerationTemplate(), enhanced, pollinationsAttempts, "pollinations"); err == nil && image != "" {
		fmt.Printf("[ai-image] final source=image-service elapsed_ms=%d\n", time.Since(start).Milliseconds())
		return imageGenerationResult{
			Image:  image,
			Source: "image-service",
		}, nil
	} else {
		primaryErr = err
	}

	fmt.Printf("[ai-image] primary failed -> trying secondary (%s) reason=%q\n", imageGenerationSecondaryProvider(), summarizeImageErr(primaryErr))

	// Optional second provider fallback via env template or Hugging Face provider mode.
	if secondaryImageEnabled() {
		secondaryTemplate := imageGenerationSecondaryTemplate()
		if image, err := fetchGeneratedSecondaryImageWithRetry(secondaryTemplate, enhanced, secondaryAttempts, "secondary-image-service"); err == nil && image != "" {
			fmt.Printf("[ai-image] final source=secondary-image-service provider=%s elapsed_ms=%d\n", imageGenerationSecondaryProvider(), time.Since(start).Milliseconds())
			return imageGenerationResult{
				Image:  image,
				Source: "secondary-image-service",
			}, nil
		} else {
			secondaryErr = err
			fmt.Printf("[ai-image] secondary failed provider=%s reason=%q\n", imageGenerationSecondaryProvider(), summarizeImageErr(secondaryErr))
		}
	} else {
		fmt.Printf("[ai-image] secondary disabled; using fallback if needed\n")
	}

	warning := "Primary image provider unavailable; using fallback artwork."
	retryAfter := 0
	if isRateLimitedImageErr(primaryErr) || isRateLimitedImageErr(secondaryErr) {
		warning = "Image provider is rate-limited right now. Wait 30-60 seconds, then try again."
		retryAfter = 45
	}

	// Fallback to SVG with original prompt.
	fmt.Printf("[ai-image] final source=fallback-svg warning=%q elapsed_ms=%d\n", warning, time.Since(start).Milliseconds())
	return imageGenerationResult{
		Image:             svgDataURL(prompt),
		Source:            "fallback-svg",
		Warning:           warning,
		RetryAfterSeconds: retryAfter,
	}, nil
}

func summarizePromptForLog(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return ""
	}
	if len(trimmed) <= 80 {
		return trimmed
	}
	return trimmed[:77] + "..."
}

func summarizeImageErr(err error) string {
	if err == nil {
		return ""
	}
	text := strings.TrimSpace(err.Error())
	if len(text) <= 200 {
		return text
	}
	return text[:197] + "..."
}

func isRateLimitedImageErr(err error) bool {
	if err == nil {
		return false
	}
	serviceErr, ok := err.(*imageServiceError)
	if !ok {
		return false
	}
	return serviceErr.StatusCode == 402 || serviceErr.StatusCode == 429
}

func isRetryableImageErr(err error) bool {
	if err == nil {
		return false
	}
	serviceErr, ok := err.(*imageServiceError)
	if !ok {
		// Network / other transient errors are retried.
		return true
	}
	if serviceErr.StatusCode == 402 || serviceErr.StatusCode == 429 {
		return true
	}
	if serviceErr.StatusCode >= 500 {
		return true
	}
	return false
}

func fetchGeneratedImageWithRetry(template, prompt string, maxAttempts int, provider string) (string, error) {
	if maxAttempts < 1 {
		maxAttempts = 1
	}

	var lastErr error
	for attempt := 1; attempt <= maxAttempts; attempt++ {
		image, err := fetchGeneratedImageWithTemplate(template, prompt, provider)
		if err == nil && image != "" {
			return image, nil
		}

		lastErr = err
		if attempt < maxAttempts && isRetryableImageErr(err) {
			// Short linear backoff: 1s, 2s, ...
			time.Sleep(time.Duration(attempt) * time.Second)
			continue
		}
		break
	}

	if lastErr == nil {
		lastErr = fmt.Errorf("image generation failed")
	}
	return "", lastErr
}

func fetchGeneratedSecondaryImageWithRetry(template, prompt string, maxAttempts int, provider string) (string, error) {
	if maxAttempts < 1 {
		maxAttempts = 1
	}

	var lastErr error
	for attempt := 1; attempt <= maxAttempts; attempt++ {
		image, err := fetchGeneratedSecondaryImage(template, prompt, provider)
		if err == nil && image != "" {
			return image, nil
		}

		lastErr = err
		if attempt < maxAttempts && isRetryableImageErr(err) {
			// Short linear backoff: 1s, 2s, ...
			time.Sleep(time.Duration(attempt) * time.Second)
			continue
		}
		break
	}

	if lastErr == nil {
		lastErr = fmt.Errorf("image generation failed")
	}
	return "", lastErr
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
	return fetchGeneratedImageWithTemplate(imageGenerationTemplate(), prompt, "pollinations")
}

func fetchGeneratedSecondaryImage(template, prompt, provider string) (string, error) {
	secondaryProvider := imageGenerationSecondaryProvider()
	if secondaryProvider == "huggingface" {
		return fetchGeneratedImageFromHuggingFace(template, prompt, provider)
	}

	return fetchGeneratedImageWithTemplate(template, prompt, provider)
}

func fetchGeneratedImageFromHuggingFace(template, prompt, provider string) (string, error) {
	apiKey := strings.TrimSpace(os.Getenv("IMAGE_GENERATION_SECONDARY_API_KEY"))
	if apiKey == "" {
		apiKey = strings.TrimSpace(os.Getenv("HUGGINGFACE_API_KEY"))
	}
	if apiKey == "" {
		return "", fmt.Errorf("huggingface secondary provider requires IMAGE_GENERATION_SECONDARY_API_KEY or HUGGINGFACE_API_KEY")
	}

	model := strings.TrimSpace(os.Getenv("IMAGE_GENERATION_SECONDARY_HF_MODEL"))
	if model == "" {
		model = "black-forest-labs/FLUX.1-schnell"
	}

	endpoints := buildHuggingFaceEndpoints(strings.TrimSpace(template), model)
	if len(endpoints) == 0 {
		return "", fmt.Errorf("no huggingface endpoint configured")
	}

	// Use Hugging Face inference request format: {"inputs": "...", "options": {...}}
	body, err := json.Marshal(gin.H{
		"inputs": prompt,
		"options": gin.H{
			"wait_for_model": true,
		},
	})
	if err != nil {
		return "", err
	}

	var lastErr error
	for _, endpoint := range endpoints {
		fmt.Printf("[ai-image] secondary huggingface endpoint=%s model=%s\n", endpoint, model)
		image, err := callHuggingFaceEndpoint(endpoint, apiKey, body, provider)
		if err == nil && image != "" {
			return image, nil
		}
		lastErr = err
	}

	if lastErr == nil {
		lastErr = fmt.Errorf("huggingface image generation failed")
	}
	return "", lastErr
}

func buildHuggingFaceEndpoints(template, model string) []string {
	if template != "" {
		normalized := strings.TrimSpace(template)
		if strings.HasPrefix(normalized, "http://") || strings.HasPrefix(normalized, "https://") {
			return []string{normalized}
		}
		return []string{normalized}
	}

	// Use Hugging Face router endpoint with hf-inference path
	return []string{
		"https://router.huggingface.co/hf-inference/models/" + model,
	}
}

func callHuggingFaceEndpoint(endpoint, apiKey string, body []byte, provider string) (string, error) {
	req, err := http.NewRequest(http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		return "", err
	}
	req.Header.Set("Authorization", "Bearer "+apiKey)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 45 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	responseBody, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", err
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", &imageServiceError{
			StatusCode: resp.StatusCode,
			Provider:   provider,
			Body:       strings.TrimSpace(string(responseBody)),
		}
	}

	// For Hugging Face v1/images/generations endpoint, response is binary image data
	contentType := resp.Header.Get("Content-Type")
	if contentType == "" {
		contentType = "image/jpeg"
	} else if idx := strings.Index(contentType, ";"); idx >= 0 {
		contentType = contentType[:idx]
	}

	if strings.HasPrefix(strings.ToLower(contentType), "application/json") {
		return "", &imageServiceError{
			StatusCode: 502,
			Provider:   provider,
			Body:       "huggingface returned JSON instead of image payload",
		}
	}

	return fmt.Sprintf("data:%s;base64,%s", contentType, base64.StdEncoding.EncodeToString(responseBody)), nil
}

func fetchGeneratedImageWithTemplate(template, prompt, provider string) (string, error) {
	resolved := strings.ReplaceAll(template, "{prompt}", url.PathEscape(prompt))

	// Add a random seed to encourage variation on regenerate
	seed := rand.Intn(1_000_000_000)
	if strings.Contains(resolved, "?") {
		resolved = fmt.Sprintf("%s&seed=%d", resolved, seed)
	} else {
		resolved = fmt.Sprintf("%s?seed=%d", resolved, seed)
	}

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
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 1024))
		return "", &imageServiceError{
			StatusCode: resp.StatusCode,
			Provider:   provider,
			Body:       strings.TrimSpace(string(body)),
		}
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

	// Use the higher-quality `flux` model by default and suppress logos
	return "https://image.pollinations.ai/prompt/{prompt}?width=1024&height=1024&model=flux&nologo=true"
}

func imageGenerationSecondaryTemplate() string {
	return strings.TrimSpace(os.Getenv("IMAGE_GENERATION_SECONDARY_URL_TEMPLATE"))
}

func imageGenerationSecondaryProvider() string {
	provider := strings.ToLower(strings.TrimSpace(os.Getenv("IMAGE_GENERATION_SECONDARY_PROVIDER")))
	if provider == "" {
		return "template"
	}
	return provider
}

func secondaryImageEnabled() bool {
	provider := imageGenerationSecondaryProvider()
	if provider == "huggingface" {
		return strings.TrimSpace(os.Getenv("IMAGE_GENERATION_SECONDARY_API_KEY")) != "" || strings.TrimSpace(os.Getenv("HUGGINGFACE_API_KEY")) != ""
	}
	return imageGenerationSecondaryTemplate() != ""
}

// enhancePrompt wraps the user's raw prompt with styling guidance to improve
// image-generation quality (prompt engineering). Keeps empty prompts unchanged.
func enhancePrompt(raw string) string {
	p := strings.TrimSpace(raw)
	if p == "" {
		return p
	}
	return fmt.Sprintf("A high-quality 3D digital rendering of %s", p)
}

func init() {
	rand.Seed(time.Now().UnixNano())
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

// MetaplexTokenMetadata represents the on-chain Metaplex Token Metadata account structure
type MetaplexTokenMetadata struct {
	Key                 uint8    // 4
	UpdateAuthority     [32]byte // 32
	Mint                [32]byte // 32
	Data                MetaplexMetadataData
	PrimarySaleHappened bool
	IsMutable           bool
	OwnerBump           uint8
	EditionNonce        uint8
	TokenStandard       *uint8
	Collection          *MetaplexCollection
	Uses                *MetaplexUses
	CollectionDetails   *MetaplexCollectionDetails
}

type MetaplexMetadataData struct {
	Name                 string
	Symbol               string
	URI                  string
	SellerFeeBasisPoints uint16
	Creators             []MetaplexCreator
}

type MetaplexCreator struct {
	Address  [32]byte
	Verified bool
	Share    uint8
}

type MetaplexCollection struct {
	Verified bool
	Key      [32]byte
}

type MetaplexUses struct {
	Usemethod uint8
	Remaining uint64
	Total     uint64
}

type MetaplexCollectionDetails struct {
	Size uint64
}

// getMetaplexMetadata fetches Metaplex metadata for a given mint address
func (a *APIServer) getMetaplexMetadata(ctx context.Context, mintStr string) (*MetaplexTokenMetadata, error) {
	// Parse the mint address
	mint, err := solana.PublicKeyFromBase58(mintStr)
	if err != nil {
		return nil, fmt.Errorf("invalid mint address: %w", err)
	}

	// Derive the metadata PDA
	// Metaplex Token Metadata program ID (standard):
	// metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s
	metaplexProgramID, err := solana.PublicKeyFromBase58("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s")
	if err != nil {
		return nil, fmt.Errorf("invalid metaplex program id: %w", err)
	}
	metadataSeeds := [][]byte{
		[]byte("metadata"),
		metaplexProgramID[:],
		mint[:],
	}
	metadataAddress, _, err := solana.FindProgramAddress(metadataSeeds, metaplexProgramID)
	if err != nil {
		return nil, fmt.Errorf("failed to derive metadata PDA: %w", err)
	}

	// Fetch the account from RPC
	client := rpc.New(a.rpcURL)
	account, err := client.GetAccountInfo(ctx, metadataAddress)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch metadata account: %w", err)
	}

	if account == nil {
		return nil, fmt.Errorf("metadata account not found")
	}

	// Parse the account data
	metadata := &MetaplexTokenMetadata{}
	if err := parseMetaplexMetadata(account.Value.Data.GetBinary(), metadata); err != nil {
		return nil, fmt.Errorf("failed to parse metadata: %w", err)
	}

	return metadata, nil
}

// parseMetaplexMetadata parses the raw account data into a MetaplexTokenMetadata struct
func parseMetaplexMetadata(data []byte, metadata *MetaplexTokenMetadata) error {
	if len(data) < 1 {
		return fmt.Errorf("metadata account data too short")
	}

	offset := 0

	// Key (1 byte)
	metadata.Key = data[offset]
	offset += 1

	if metadata.Key != 4 {
		return fmt.Errorf("invalid metadata key: expected 4, got %d", metadata.Key)
	}

	// UpdateAuthority (32 bytes)
	if offset+32 > len(data) {
		return fmt.Errorf("insufficient data for update authority")
	}
	copy(metadata.UpdateAuthority[:], data[offset:offset+32])
	offset += 32

	// Mint (32 bytes)
	if offset+32 > len(data) {
		return fmt.Errorf("insufficient data for mint")
	}
	copy(metadata.Mint[:], data[offset:offset+32])
	offset += 32

	// MetadataData
	// Name (string: 4 bytes length + data)
	if offset+4 > len(data) {
		return fmt.Errorf("insufficient data for name length")
	}
	nameLen := binary.LittleEndian.Uint32(data[offset : offset+4])
	offset += 4
	if offset+int(nameLen) > len(data) {
		return fmt.Errorf("insufficient data for name")
	}
	metadata.Data.Name = string(data[offset : offset+int(nameLen)])
	offset += int(nameLen)

	// Symbol (string: 4 bytes length + data)
	if offset+4 > len(data) {
		return fmt.Errorf("insufficient data for symbol length")
	}
	symbolLen := binary.LittleEndian.Uint32(data[offset : offset+4])
	offset += 4
	if offset+int(symbolLen) > len(data) {
		return fmt.Errorf("insufficient data for symbol")
	}
	metadata.Data.Symbol = string(data[offset : offset+int(symbolLen)])
	offset += int(symbolLen)

	// URI (string: 4 bytes length + data)
	if offset+4 > len(data) {
		return fmt.Errorf("insufficient data for URI length")
	}
	uriLen := binary.LittleEndian.Uint32(data[offset : offset+4])
	offset += 4
	if offset+int(uriLen) > len(data) {
		return fmt.Errorf("insufficient data for URI")
	}
	metadata.Data.URI = string(data[offset : offset+int(uriLen)])
	offset += int(uriLen)

	// SellerFeeBasisPoints (2 bytes)
	if offset+2 > len(data) {
		return fmt.Errorf("insufficient data for seller fee basis points")
	}
	metadata.Data.SellerFeeBasisPoints = binary.LittleEndian.Uint16(data[offset : offset+2])
	offset += 2

	// Creators (vector: 4 bytes length + creators)
	if offset+4 > len(data) {
		return fmt.Errorf("insufficient data for creators length")
	}
	creatorsLen := binary.LittleEndian.Uint32(data[offset : offset+4])
	offset += 4
	metadata.Data.Creators = make([]MetaplexCreator, creatorsLen)
	for i := 0; i < int(creatorsLen); i++ {
		// Address (32 bytes)
		if offset+32 > len(data) {
			return fmt.Errorf("insufficient data for creator address")
		}
		copy(metadata.Data.Creators[i].Address[:], data[offset:offset+32])
		offset += 32

		// Verified (1 byte)
		if offset+1 > len(data) {
			return fmt.Errorf("insufficient data for creator verified")
		}
		metadata.Data.Creators[i].Verified = data[offset] != 0
		offset += 1

		// Share (1 byte)
		if offset+1 > len(data) {
			return fmt.Errorf("insufficient data for creator share")
		}
		metadata.Data.Creators[i].Share = data[offset]
		offset += 1
	}

	// PrimarySaleHappened (1 byte)
	if offset+1 > len(data) {
		return fmt.Errorf("insufficient data for primary sale happened")
	}
	metadata.PrimarySaleHappened = data[offset] != 0
	offset += 1

	// IsMutable (1 byte)
	if offset+1 > len(data) {
		return fmt.Errorf("insufficient data for is mutable")
	}
	metadata.IsMutable = data[offset] != 0
	offset += 1

	return nil
}

// getMetaplexRoyalty fetches the royalty basis points from Metaplex metadata
func (a *APIServer) getMetaplexRoyalty(ctx context.Context, mintStr string) *uint16 {
	metadata, err := a.getMetaplexMetadata(ctx, mintStr)
	if err != nil {
		// Log but don't fail - we'll just not have royalty info
		fmt.Printf("failed to fetch metaplex metadata for %s: %v\n", mintStr, err)
		return nil
	}

	if metadata != nil && metadata.Data.SellerFeeBasisPoints > 0 {
		return &metadata.Data.SellerFeeBasisPoints
	}
	return nil
}

type OffChainMetadata struct {
	Name        string                   `json:"name"`
	Description string                   `json:"description"`
	Image       string                   `json:"image"`
	Attributes  []map[string]interface{} `json:"attributes"`
	Symbol      string                   `json:"symbol"`
	URI         string                   `json:"uri"`
	Properties  map[string]interface{}   `json:"properties"`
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
	response.NFT = &NFTMetadata{
		Mint:        listing.Mint,
		Name:        fmt.Sprintf("NFT %s", listing.Mint[:8]),
		Symbol:      "NFT",
		Description: "NFT from Purple Mango Marketplace",
		Image:       fmt.Sprintf("https://via.placeholder.com/800x800/1A1030/7C3AED?text=%s", listing.Mint[:6]),
		Creator:     listing.Seller,
		Owner:       listing.Seller,
		UtilityType: "collectible",
		Attributes:  map[string]interface{}{},
		CreatedAt:   listing.CreatedAt.Format(time.RFC3339),
		UpdatedAt:   listing.UpdatedAt.Format(time.RFC3339),
	}

	if registry, err := a.db.GetMintRegistry(listing.Mint); err == nil && registry != nil {
		if utilityType := strings.TrimSpace(registry.UtilityType); utilityType != "" {
			response.NFT.UtilityType = utilityType
		}
	}

	// Fetch Metaplex metadata to enhance response with real on-chain data
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if metadata, err := a.getMetaplexMetadata(ctx, listing.Mint); err == nil && metadata != nil {
		// Update with real Metaplex data
		response.NFT.Name = strings.TrimSpace(metadata.Data.Name)
		response.NFT.Symbol = strings.TrimSpace(metadata.Data.Symbol)

		// Set royalty if present
		if metadata.Data.SellerFeeBasisPoints > 0 {
			response.NFT.RoyaltyBasisPoints = &metadata.Data.SellerFeeBasisPoints
		}

		// Try to fetch off-chain metadata for attributes
		if metadata.Data.URI != "" {
			if offChainMeta, err := a.fetchOffChainMetadata(metadata.Data.URI); err == nil {
				if offChainMeta != nil {
					// Convert attributes array to map format (trait_type -> value)
					if len(offChainMeta.Attributes) > 0 {
						attrsMap := make(map[string]interface{})
						for _, attr := range offChainMeta.Attributes {
							// Metaplex attributes have trait_type and value fields
							if traitType, ok := attr["trait_type"]; ok {
								if value, ok := attr["value"]; ok {
									attrsMap[fmt.Sprintf("%v", traitType)] = value
								}
							}
						}
						if len(attrsMap) > 0 {
							response.NFT.Attributes = attrsMap
						}
					}
					if offChainMeta.Image != "" {
						response.NFT.Image = offChainMeta.Image
					}
					if offChainMeta.Description != "" {
						response.NFT.Description = offChainMeta.Description
					}
				}
			}
		}
	}

	return response
}

// enrichSale enhances a sale with NFT metadata
func (a *APIServer) enrichSale(sale models.NFTSale) SaleResponse {
	response := SaleResponse{
		ID:        sale.ID,
		Mint:      sale.Mint,
		Seller:    sale.Seller,
		Buyer:     sale.Buyer,
		Price:     sale.Price,
		Signature: sale.Signature,
		CreatedAt: sale.SoldAt.Format(time.RFC3339),
	}

	// Create a basic NFT metadata response
	response.NFT = &NFTMetadata{
		Mint:        sale.Mint,
		Name:        fmt.Sprintf("NFT %s", sale.Mint[:8]),
		Symbol:      "NFT",
		Description: "NFT from Purple Mango Marketplace",
		Image:       fmt.Sprintf("https://via.placeholder.com/800x800/1A1030/7C3AED?text=%s", sale.Mint[:6]),
		Creator:     sale.Seller,
		Owner:       sale.Buyer,
		UtilityType: "collectible",
		Attributes:  map[string]interface{}{},
		CreatedAt:   sale.SoldAt.Format(time.RFC3339),
		UpdatedAt:   sale.SoldAt.Format(time.RFC3339),
	}

	// Look up NFT metadata in MintRegistry if available
	if registry, err := a.db.GetMintRegistry(sale.Mint); err == nil && registry != nil {
		if utilityType := strings.TrimSpace(registry.UtilityType); utilityType != "" {
			response.NFT.UtilityType = utilityType
		}
	}

	// Fetch Metaplex metadata to enhance response with real on-chain data
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if metadata, err := a.getMetaplexMetadata(ctx, sale.Mint); err == nil && metadata != nil {
		// Update with real Metaplex data
		response.NFT.Name = strings.TrimSpace(metadata.Data.Name)
		response.NFT.Symbol = strings.TrimSpace(metadata.Data.Symbol)

		// Set royalty if present
		if metadata.Data.SellerFeeBasisPoints > 0 {
			response.NFT.RoyaltyBasisPoints = &metadata.Data.SellerFeeBasisPoints
		}

		// Try to fetch off-chain metadata for attributes
		if metadata.Data.URI != "" {
			if offChainMeta, err := a.fetchOffChainMetadata(metadata.Data.URI); err == nil {
				if offChainMeta != nil {
					// Convert attributes array to map format (trait_type -> value)
					if len(offChainMeta.Attributes) > 0 {
						attrsMap := make(map[string]interface{})
						for _, attr := range offChainMeta.Attributes {
							// Metaplex attributes have trait_type and value fields
							if traitType, ok := attr["trait_type"]; ok {
								if value, ok := attr["value"]; ok {
									attrsMap[fmt.Sprintf("%v", traitType)] = value
								}
							}
						}
						if len(attrsMap) > 0 {
							response.NFT.Attributes = attrsMap
						}
					}
					if offChainMeta.Image != "" {
						response.NFT.Image = offChainMeta.Image
					}
					if offChainMeta.Description != "" {
						response.NFT.Description = offChainMeta.Description
					}
				}
			}
		}
	}

	return response
}

// fetchOffChainMetadata fetches JSON metadata from a URI (IPFS or HTTP)
func (a *APIServer) fetchOffChainMetadata(uri string) (*OffChainMetadata, error) {
	// Handle IPFS URIs
	if strings.HasPrefix(uri, "ipfs://") {
		cid := strings.TrimPrefix(uri, "ipfs://")
		uri = fmt.Sprintf("https://ipfs.io/ipfs/%s", cid)
	}

	// Fetch the metadata
	client := &http.Client{Timeout: 5 * time.Second}
	resp, err := client.Get(uri)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch metadata from %s: %w", uri, err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("failed to fetch metadata: status %d", resp.StatusCode)
	}

	body, err := ioutil.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read metadata response: %w", err)
	}

	metadata := &OffChainMetadata{}
	if err := json.Unmarshal(body, metadata); err != nil {
		return nil, fmt.Errorf("failed to parse metadata JSON: %w", err)
	}

	return metadata, nil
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

func cidFromURI(uri string) string {
	trimmed := strings.TrimSpace(uri)
	if strings.HasPrefix(trimmed, "ipfs://") {
		return strings.TrimPrefix(trimmed, "ipfs://")
	}

	if strings.HasPrefix(trimmed, "https://") || strings.HasPrefix(trimmed, "http://") {
		if parsed, err := url.Parse(trimmed); err == nil {
			parts := strings.Split(strings.Trim(parsed.Path, "/"), "/")
			if len(parts) >= 2 && parts[0] == "ipfs" {
				return parts[1]
			}
		}
	}

	return ""
}

func (a *APIServer) metadataFilePath(id string) string {
	return filepath.Join(a.metadataDir, id+".json")
}
