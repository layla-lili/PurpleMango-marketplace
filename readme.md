## Local Development Notes

``` sh
The local Solana test validator does not persist state between restarts.
To reset both chain and database together:

    make reset

This wipes the ledger, resets the DB, redeploys the program,
and re-seeds three sample NFTs. Chain and database are always in sync.

To resume without wiping state:

    make resume

On devnet/mainnet this is not an issue — the chain never resets
and the indexer maintains sync automatically.
```