const express = require('express');
const cors = require('cors');
const { Connection, PublicKey, clusterApiUrl } = require('@solana/web3.js');
const { Metaplex } = require('@metaplex-foundation/js');

const app = express();
app.use(cors());
app.use(express.json());

// Connect to Solana devnet
const connection = new Connection(clusterApiUrl('devnet'), 'confirmed');
const metaplex = Metaplex.make(connection);

// In-memory storage
let nfts = [];
let listings = [];

// Helper function to fetch NFT metadata
async function fetchNFTMetadata(mintAddress) {
  try {
    const mintPublicKey = new PublicKey(mintAddress);
    
    // Fetch NFT from Metaplex
    const nft = await metaplex.nfts().findByMint({ mintAddress: mintPublicKey });
    
    // Fetch the JSON metadata
    let metadata = {
      name: nft.name || 'Unnamed NFT',
      symbol: nft.symbol || '',
      description: '',
      image: null,
    };

    // If there's a URI, fetch the full metadata
    if (nft.uri) {
      try {
        const response = await fetch(nft.uri);
        const json = await response.json();
        metadata = {
          name: json.name || nft.name || 'Unnamed NFT',
          symbol: nft.symbol || json.symbol || '',
          description: json.description || '',
          image: json.image || null,
          attributes: json.attributes || [],
        };
      } catch (err) {
        console.log('Could not fetch metadata JSON:', err.message);
      }
    }

    return {
      mintAddress,
      ...metadata,
      owner: nft.updateAuthorityAddress?.toString() || null,
    };
  } catch (error) {
    console.error('Error fetching NFT metadata:', error);
    return {
      mintAddress,
      name: 'Error Loading NFT',
      symbol: '',
      description: 'Could not load NFT metadata',
      image: null,
      owner: null,
    };
  }
}

// Get all NFTs
app.get('/api/nfts', async (req, res) => {
  // Return NFTs with their metadata
  const nftsWithMetadata = await Promise.all(
    nfts.map(nft => fetchNFTMetadata(nft.mintAddress))
  );
  res.json(nftsWithMetadata);
});

// Submit NFT
app.post('/api/nfts/submit', async (req, res) => {
  const { mintAddress } = req.body;
  
  // Check if already exists
  if (nfts.find(n => n.mintAddress === mintAddress)) {
    return res.status(400).json({ error: 'NFT already exists' });
  }

  // Fetch metadata before adding
  const metadata = await fetchNFTMetadata(mintAddress);
  
  nfts.push({ mintAddress, addedAt: Date.now() });
  res.json({ success: true, nft: metadata });
});

// Get NFT details
app.get('/api/nfts/:mint', async (req, res) => {
  const mintAddress = req.params.mint;
  const nft = nfts.find(n => n.mintAddress === mintAddress);
  
  if (!nft) {
    return res.status(404).json({ error: 'NFT not found' });
  }

  const metadata = await fetchNFTMetadata(mintAddress);
  res.json(metadata);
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