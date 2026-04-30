package indexer

import (
	"bytes"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"fmt"
	"strings"

	"github.com/gagliardetto/solana-go"
)

type Event interface {
	EventName() string
}

type NFTListedEvent struct {
	Mint    solana.PublicKey
	Seller  solana.PublicKey
	Price   uint64
	Listing solana.PublicKey
}

func (e NFTListedEvent) EventName() string { return "NFTListed" }

type NFTSoldEvent struct {
	Mint    solana.PublicKey
	Buyer   solana.PublicKey
	Seller  solana.PublicKey
	Price   uint64
	Listing solana.PublicKey
}

func (e NFTSoldEvent) EventName() string { return "NFTSold" }

type ListingCancelledEvent struct {
    Mint    solana.PublicKey
    Seller  solana.PublicKey
    Listing solana.PublicKey  // 
}

func (e ListingCancelledEvent) EventName() string { return "ListingCancelled" }

var ErrNoEvent = errors.New("no indexer event found in logs")

var (
	nftListedDiscriminator        = anchorEventDiscriminator("NFTListed")
	nftSoldDiscriminator          = anchorEventDiscriminator("NFTSold")
	listingCancelledDiscriminator = anchorEventDiscriminator("ListingCancelled")
)

func DecodeEvent(logs []string) (Event, error) {
	for _, line := range logs {
		encoded, ok := extractAnchorData(line)
		if !ok {
			continue
		}

		payload, err := base64.StdEncoding.DecodeString(encoded)
		if err != nil {
			continue
		}
		if len(payload) < 8 {
			continue
		}

		discriminator := payload[:8]
		body := payload[8:]

		switch {
		case bytes.Equal(discriminator, nftListedDiscriminator[:]):
			event, err := decodeNFTListed(body)
			if err != nil {
				return nil, err
			}
			return event, nil
		case bytes.Equal(discriminator, nftSoldDiscriminator[:]):
			event, err := decodeNFTSold(body)
			if err != nil {
				return nil, err
			}
			return event, nil
		case bytes.Equal(discriminator, listingCancelledDiscriminator[:]):
			event, err := decodeListingCancelled(body)
			if err != nil {
				return nil, err
			}
			return event, nil
		}
	}

	return nil, ErrNoEvent
}

func anchorEventDiscriminator(eventName string) [8]byte {
	h := sha256.Sum256([]byte("event:" + eventName))
	var out [8]byte
	copy(out[:], h[:8])
	return out
}

func extractAnchorData(line string) (string, bool) {
	const dataPrefix = "Program data: "
	const logPrefix = "Program log: "

	if strings.HasPrefix(line, dataPrefix) {
		return strings.TrimSpace(strings.TrimPrefix(line, dataPrefix)), true
	}

	if !strings.HasPrefix(line, logPrefix) {
		return "", false
	}

	msg := strings.TrimSpace(strings.TrimPrefix(line, logPrefix))
	if strings.HasPrefix(msg, dataPrefix) {
		return strings.TrimSpace(strings.TrimPrefix(msg, dataPrefix)), true
	}

	return "", false
}

func decodeNFTListed(body []byte) (NFTListedEvent, error) {
	reader := bytes.NewReader(body)
	mint, err := readPubkey(reader)
	if err != nil {
		return NFTListedEvent{}, fmt.Errorf("decode NFTListed mint: %w", err)
	}
	seller, err := readPubkey(reader)
	if err != nil {
		return NFTListedEvent{}, fmt.Errorf("decode NFTListed seller: %w", err)
	}
	price, err := readU64(reader)
	if err != nil {
		return NFTListedEvent{}, fmt.Errorf("decode NFTListed price: %w", err)
	}
	listing, err := readPubkey(reader)
	if err != nil {
		return NFTListedEvent{}, fmt.Errorf("decode NFTListed listing: %w", err)
	}

	return NFTListedEvent{Mint: mint, Seller: seller, Price: price, Listing: listing}, nil
}

func decodeNFTSold(body []byte) (NFTSoldEvent, error) {
	reader := bytes.NewReader(body)
	mint, err := readPubkey(reader)
	if err != nil {
		return NFTSoldEvent{}, fmt.Errorf("decode NFTSold mint: %w", err)
	}
	buyer, err := readPubkey(reader)
	if err != nil {
		return NFTSoldEvent{}, fmt.Errorf("decode NFTSold buyer: %w", err)
	}
	seller, err := readPubkey(reader)
	if err != nil {
		return NFTSoldEvent{}, fmt.Errorf("decode NFTSold seller: %w", err)
	}
	price, err := readU64(reader)
	if err != nil {
		return NFTSoldEvent{}, fmt.Errorf("decode NFTSold price: %w", err)
	}
	listing, err := readPubkey(reader)
	if err != nil {
		return NFTSoldEvent{}, fmt.Errorf("decode NFTSold listing: %w", err)
	}

	return NFTSoldEvent{Mint: mint, Buyer: buyer, Seller: seller, Price: price, Listing: listing}, nil
}

func decodeListingCancelled(body []byte) (ListingCancelledEvent, error) {
    reader := bytes.NewReader(body)
    mint, err := readPubkey(reader)
    if err != nil { return ListingCancelledEvent{}, err }
    seller, err := readPubkey(reader)
    if err != nil { return ListingCancelledEvent{}, err }
    listing, err := readPubkey(reader)  // add this
    if err != nil { return ListingCancelledEvent{}, err }
    return ListingCancelledEvent{Mint: mint, Seller: seller, Listing: listing}, nil
}

func readPubkey(reader *bytes.Reader) (solana.PublicKey, error) {
	b := make([]byte, 32)
	if _, err := reader.Read(b); err != nil {
		return solana.PublicKey{}, err
	}
	return solana.PublicKeyFromBytes(b), nil
}

func readU64(reader *bytes.Reader) (uint64, error) {
	var n uint64
	if err := binary.Read(reader, binary.LittleEndian, &n); err != nil {
		return 0, err
	}
	return n, nil
}
