package handlers

type ListingCancelledHandler struct{}

func (h ListingCancelledHandler) Handle(event any) error {
	_ = event
	// TODO: persist cancellation state.
	return nil
}
