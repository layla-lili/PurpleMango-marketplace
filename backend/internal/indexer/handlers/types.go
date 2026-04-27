package handlers

type EventRecord struct {
	EventName string
	Signature string
	Slot      uint64

	Mint    string
	Seller  string
	Buyer   string
	Listing string
	Price   uint64
}
