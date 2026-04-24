package handlers

type NFTListedHandler struct{}

func (h NFTListedHandler) Handle(event any) error {
	_ = event
	// TODO: persist listed NFT state.
	return nil
}
