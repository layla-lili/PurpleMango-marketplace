package indexer

import "sync"

type Checkpoint struct {
	mu             sync.RWMutex
	lastSlot       uint64
	lastSignature  string
	totalProcessed int64
}

func NewCheckpoint() *Checkpoint {
	return &Checkpoint{}
}

func (c *Checkpoint) Update(slot uint64, signature string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.lastSlot = slot
	c.lastSignature = signature
	c.totalProcessed++
}

func (c *Checkpoint) Get() (slot uint64, signature string, total int64) {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.lastSlot, c.lastSignature, c.totalProcessed
}

func (c *Checkpoint) GetSlot() uint64 {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.lastSlot
}

func (c *Checkpoint) GetLastSignature() string {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.lastSignature
}

func (c *Checkpoint) loadFromDB(slot uint64, signature string, total int64) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.lastSlot = slot
	c.lastSignature = signature
	c.totalProcessed = total
}
