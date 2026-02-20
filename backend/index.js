// backend/index.js
const express = require('express');
const cors = require('cors');
const { Connection, PublicKey } = require('@solana/web3.js');

const app = express();
app.use(cors());
app.use(express.json());

// In-memory storage for TODAY (replace with DB later)
let listings = [];
let nfts = [];

// Get all NFTs
app.get('/api/nfts', (req, res) => {
    res.json(nfts);
});

// Submit NFT
app.post('/api/nfts/submit', (req, res) => {
    const { mintAddress, tokenId } = req.body;
    nfts.push({ mintAddress, tokenId, addedAt: Date.now() });
    res.json({ success: true });
});

// Get NFT details
app.get('/api/nfts/:mint', (req, res) => {
    const nft = nfts.find(n => n.mintAddress === req.params.mint);
    res.json(nft || {});
});

// Get listings
app.get('/api/listings', (req, res) => {
    res.json(listings);
});

// Add listing
app.post('/api/listings', (req, res) => {
    listings.push(req.body);
    res.json({ success: true });
});

app.listen(8080, () => console.log('Server running on :8080'));