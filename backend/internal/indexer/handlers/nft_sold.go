package handlers

type NFTSoldHandler struct{}

func (h NFTSoldHandler) Handle(event any) error {
	_ = event
	// TODO: persist sold NFT state.
	return nil
}
