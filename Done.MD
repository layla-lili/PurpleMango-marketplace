``` shell
anchor init nft_marketplace
yarn install v1.22.22
info No lockfile found.
(node:42844) [DEP0169] DeprecationWarning: `url.parse()` behavior is not standardized and prone to errors that have security implications. Use the WHATWG URL API instead. CVEs are not issued for `url.parse()` vulnerabilities.
(Use `node --trace-deprecation ...` to show where the warning was created)
[1/4] 🔍  Resolving packages...
warning mocha > glob@7.2.0: Old versions of glob are not supported, and contain widely publicized security vulnerabilities, which have been fixed in the current version. Please update. Support for old versions may be purchased (at exorbitant rates) by contacting i@izs.me
warning mocha > glob > inflight@1.0.6: This module is not supported, and leaks memory. Do not use it. Check out lru-cache if you want a good and tested way to coalesce async requests by a key value, which is much more comprehensive and powerful.
[2/4] 🚚  Fetching packages...
[3/4] 🔗  Linking dependencies...
[4/4] 🔨  Building fresh packages...
success Saved lockfile.
✨  Done in 24.29s.
Failed to install node modules
hint: Using 'master' as the name for the initial branch. This default branch name
hint: is subject to change. To configure the initial branch name to use in all
hint: of your new repositories, which will suppress this warning, call:
hint:
hint:   git config --global init.defaultBranch <name>
hint:
hint: Names commonly chosen instead of 'master' are 'main', 'trunk' and
hint: 'development'. The just-created branch can be renamed via this command:
hint:
hint:   git branch -m <name>
Initialized empty Git repository in /Users/laylaabdulla/nft-marketplace/nft_marketplace/.git/
nft_marketplace initialized

```

### Added to cargo.toml:
``` toml
[dependencies]
anchor-lang = "0.24.2"
anchor-spl = "0.24.2"
```

### run solana local validator:
```shell
 solana-test-validator             
--faucet-sol argument ignored, ledger already exists
Ledger location: test-ledger
Log: test-ledger/validator.log
⠐ Initializing...                                                                                                   Waiting for fees to stabilize 1...
Identity: DedHK4E8c97FcVib1NXbc7ht3j9bqUtcwZwEpda17pWU
Genesis Hash: 9BmrUJr9Ed99Nk9n4QVeyVyfUKXDtXtea5vgWo3Rx5Sw
Version: 3.1.6
Shred Version: 35236
Gossip Address: 127.0.0.1:8000
TPU Address: 127.0.0.1:8003
JSON RPC URL: http://127.0.0.1:8899
WebSocket PubSub URL: ws://127.0.0.1:8900
⠦ 00:02:51 | Processed Slot: 558 | Confirmed Slot: 558 | Finalized Slot: 527 | Full Snapshot Slot: 500 | Incremental S                                                                                                
```

### Build
```shell
# Build
anchor build                      
    Finished `release` profile [optimized] target(s) in 0.17s
    Finished `test` profile [unoptimized + debuginfo] target(s) in 0.20s
     Running unittests src/lib.rs (/Users/laylaabdulla/nft-marketplace/nft_marketplace/target/debug/deps/nft_marketplace-db42b7a6361071c3)
# Test on local validator
solana-test-validator  # In one terminal
solana-test-validator             
--faucet-sol argument ignored, ledger already exists
Ledger location: test-ledger
Log: test-ledger/validator.log
⠐ Initializing...                                                                                                   Waiting for fees to stabilize 1...
Identity: DedHK4E8c97FcVib1NXbc7ht3j9bqUtcwZwEpda17pWU
Genesis Hash: 9BmrUJr9Ed99Nk9n4QVeyVyfUKXDtXtea5vgWo3Rx5Sw
Version: 3.1.6
Shred Version: 35236
Gossip Address: 127.0.0.1:8000
TPU Address: 127.0.0.1:8003
JSON RPC URL: http://127.0.0.1:8899
WebSocket PubSub URL: ws://127.0.0.1:8900
⠙ 00:16:15 | Processed Slot: 2237 | Confirmed Slot: 2237 | Finalized Slot: 2206 | Full Snapshot Slot: 2200 | Incremental S 
```

 # In another
 ```shell
anchor test --skip-local-validator
    Finished `release` profile [optimized] target(s) in 0.29s
    Finished `test` profile [unoptimized + debuginfo] target(s) in 0.43s
     Running unittests src/lib.rs (/Users/laylaabdulla/nft-marketplace/nft_marketplace/target/debug/deps/nft_marketplace-db42b7a6361071c3)
Deploying cluster: http://127.0.0.1:8899
Upgrade authority: /Users/laylaabdulla/.config/solana/id.json
Deploying program "nft_marketplace"...
Program path: /Users/laylaabdulla/nft-marketplace/nft_marketplace/target/deploy/nft_marketplace.so...
Program Id: EysEzU2vvGxyoEqhSv4pfNpy6d6zQe3oBYAgy58tCNYQ

Signature: oNdHQ8TgNnTXccC6yTH31rmGnBU3qR1EhcRaz6tKMSrydeA5WAWwkuLxPMpFfvFsCsnGMYzTBtP41vvsSjp1Tz6

Deploy success

Found a 'test' script in the Anchor.toml. Running it as a test suite!

Running test suite: "/Users/laylaabdulla/nft-marketplace/nft_marketplace/Anchor.toml"

yarn run v1.22.22
$ /Users/laylaabdulla/nft-marketplace/nft_marketplace/node_modules/.bin/ts-mocha -p ./tsconfig.json -t 1000000 'tests/**/*.ts'
(node:93189) [MODULE_TYPELESS_PACKAGE_JSON] Warning: Module type of file:///Users/laylaabdulla/nft-marketplace/nft_marketplace/tests/nft_marketplace.ts is not specified and it doesn't parse as CommonJS.
Reparsing as ES module because module syntax was detected. This incurs a performance overhead.
To eliminate this warning, add "type": "module" to /Users/laylaabdulla/nft-marketplace/nft_marketplace/package.json.
(Use `node --trace-warnings ...` to show where the warning was created)


  nft_marketplace
Program ID: EysEzU2vvGxyoEqhSv4pfNpy6d6zQe3oBYAgy58tCNYQ
Available instructions: list_nft, buy_nft, cancel_listing
    ✔ Can list an NFT


  1 passing (2ms)

✨  Done in 0.84s.
```

# Deploy to devnet
solana config set --url devnet
anchor deploy
,,,

# Test on local validator
solana-test-validator  # In one terminal
anchor test --skip-local-validator  # In another

# Deploy to devnet
solana config set --url devnet
```shell
solana config set --url devnet
Config File: /Users/laylaabdulla/.config/solana/cli/config.yml
RPC URL: https://api.devnet.solana.com 
WebSocket URL: wss://api.devnet.solana.com/ (computed)
Keypair Path: /Users/laylaabdulla/.config/solana/id.json 
Commitment: confirmed 
```
anchor deploy
```shell
anchor deploy
Deploying cluster: http://127.0.0.1:8899
Upgrade authority: /Users/laylaabdulla/.config/solana/id.json
Deploying program "nft_marketplace"...
Program path: /Users/laylaabdulla/nft-marketplace/nft_marketplace/target/deploy/nft_marketplace.so...
Program Id: EysEzU2vvGxyoEqhSv4pfNpy6d6zQe3oBYAgy58tCNYQ

Signature: 4jUj2QCnXvfwSfCystq18b4EYp6poaz8UfYhHxQPAfuEdeqf12PvPRekiGk5QXmeji5uXqmcefEaPkvBKYQszcko

Waiting for program EysEzU2vvGxyoEqhSv4pfNpy6d6zQe3oBYAgy58tCNYQ to be confirmed...
Program confirmed on-chain
Idl data length: 513 bytes
Step 0/513 
Idl account created: 75DaohcUxuCdHQqQSA7S44gfuSJxxMz2zdN7KcD1pFN6
Deploy success
```

## Backend
```shell
cd ..

nft-marketplace on  main [?] 
➜ mkdir backend && cd backend

nft-marketplace/backend on  main [?] 
➜ npm init -y
Wrote to /Users/laylaabdulla/nft-marketplace/backend/package.json:

{
  "name": "backend",
  "version": "1.0.0",
  "description": "",
  "main": "index.js",
  "scripts": {
    "test": "echo \"Error: no test specified\" && exit 1"
  },
  "keywords": [],
  "author": "",
  "license": "ISC",
  "type": "commonjs"
}




nft-marketplace/backend on  main [?] is 📦 1.0.0 via ⬢ v24.10.0 
➜ npm install express cors @solana/web3.js @solana/spl-token dotenv

added 138 packages, and audited 139 packages in 29s

33 packages are looking for funding
  run `npm fund` for details

3 high severity vulnerabilities

To address all issues (including breaking changes), run:
  npm audit fix --force

Run `npm audit` for details.
```

# Frontend
```shell
npx create-next-app@latest frontend
Need to install the following packages:
create-next-app@16.1.6
Ok to proceed? (y) y

✔ Would you like to use the recommended Next.js defaults? › Yes, use recommended defaults
Creating a new Next.js app in /Users/laylaabdulla/nft-marketplace/frontend.

Using npm.

Initializing project with template: app-tw 


Installing dependencies:
- next
- react
- react-dom

Installing devDependencies:
- @tailwindcss/postcss
- @types/node
- @types/react
- @types/react-dom
- eslint
- eslint-config-next
- tailwindcss
- typescript


added 427 packages, and audited 428 packages in 2m

176 packages are looking for funding
  run `npm fund` for details

16 vulnerabilities (3 moderate, 13 high)

To address issues that do not require attention, run:
  npm audit fix

To address all issues (including breaking changes), run:
  npm audit fix --force

Run `npm audit` for details.

Generating route types...
✓ Types generated successfully

Success! Created frontend at /Users/laylaabdulla/nft-marketplace/frontend


nft-marketplace on  main [?] took 2m 32.4s 
➜ cd frontend

nft-marketplace/frontend on  main [?] via ⬢ v24.10.0 
➜ npm install @solana/wallet-adapter-react @solana/wallet-adapter-react-ui @solana/wallet-adapter-wallets @solana/web3.js
npm warn ERESOLVE overriding peer dependency
npm warn ERESOLVE overriding peer dependency
npm warn ERESOLVE overriding peer dependency
npm warn ERESOLVE overriding peer dependency
npm warn deprecated inflight@1.0.6: This module is not supported, and leaks memory. Do not use it. Check out lru-cache if you want a good and tested way to coalesce async requests by a key value, which is much more comprehensive and powerful.
npm warn deprecated lodash.isequal@4.5.0: This package is deprecated. Use require('node:util').isDeepStrictEqual instead.
npm warn deprecated rimraf@3.0.2: Rimraf versions prior to v4 are no longer supported
npm warn deprecated glob@7.2.3: Old versions of glob are not supported, and contain widely publicized security vulnerabilities, which have been fixed in the current version. Please update. Support for old versions may be purchased (at exorbitant rates) by contacting i@izs.me
npm warn deprecated uuidv4@6.2.13: Package no longer supported. Contact Support at https://www.npmjs.com/support for more info.
npm warn deprecated @walletconnect/sign-client@2.19.0: Reliability and performance improvements. See: https://github.com/WalletConnect/walletconnect-monorepo/releases
npm warn deprecated @walletconnect/universal-provider@2.19.0: Reliability and performance improvements. See: https://github.com/WalletConnect/walletconnect-monorepo/releases
npm warn deprecated @toruslabs/solana-embed@2.1.0: This sdk is now deprecated. Please use @web3auth/ws-embed instead
npm warn deprecated @walletconnect/sign-client@2.19.1: Reliability and performance improvements. See: https://github.com/WalletConnect/walletconnect-monorepo/releases
npm warn deprecated @walletconnect/sign-client@2.19.1: Reliability and performance improvements. See: https://github.com/WalletConnect/walletconnect-monorepo/releases
npm warn deprecated @walletconnect/sign-client@2.19.1: Reliability and performance improvements. See: https://github.com/WalletConnect/walletconnect-monorepo/releases
npm warn deprecated @walletconnect/universal-provider@2.19.1: Reliability and performance improvements. See: https://github.com/WalletConnect/walletconnect-monorepo/releases
npm warn deprecated @walletconnect/universal-provider@2.19.1: Reliability and performance improvements. See: https://github.com/WalletConnect/walletconnect-monorepo/releases
npm warn deprecated @walletconnect/universal-provider@2.19.1: Reliability and performance improvements. See: https://github.com/WalletConnect/walletconnect-monorepo/releases

added 990 packages, changed 1 package, and audited 1418 packages in 5m

248 packages are looking for funding
  run `npm fund` for details

55 vulnerabilities (27 low, 4 moderate, 24 high)

To address issues that do not require attention, run:
  npm audit fix

To address all issues (including breaking changes), run:
  npm audit fix --force

Run `npm audit` for details.
```

### Install @solana/wallet-adapter which is the equivalent library for Solana wallet connections (Phantom, Solflare, etc.).
```shell
cd frontend
npm install @solana/wallet-adapter-react @solana/wallet-adapter-react-ui @solana/wallet-adapter-wallets @solana/web3.js @solana/wallet-adapter-base
npm warn ERESOLVE overriding peer dependency
npm warn While resolving: qrcode.react@1.0.1
npm warn Found: react@19.2.3
npm warn node_modules/react
npm warn   peer react@"*" from @keystonehq/sdk@0.19.2
npm warn   node_modules/@keystonehq/sdk
npm warn     @keystonehq/sdk@"^0.19.2" from @keystonehq/sol-keyring@0.20.0
npm warn     node_modules/@keystonehq/sol-keyring
npm warn   12 more (@react-native/virtualized-lists, ...)
npm warn
npm warn Could not resolve dependency:
npm warn peer react@"^15.5.3 || ^16.0.0 || ^17.0.0" from qrcode.react@1.0.1
npm warn node_modules/@keystonehq/sdk/node_modules/qrcode.react
npm warn   qrcode.react@"^1.0.1" from @keystonehq/sdk@0.19.2
npm warn   node_modules/@keystonehq/sdk
npm warn
npm warn Conflicting peer dependency: react@17.0.2
npm warn node_modules/react
npm warn   peer react@"^15.5.3 || ^16.0.0 || ^17.0.0" from qrcode.react@1.0.1
npm warn   node_modules/@keystonehq/sdk/node_modules/qrcode.react
npm warn     qrcode.react@"^1.0.1" from @keystonehq/sdk@0.19.2
npm warn     node_modules/@keystonehq/sdk
npm warn ERESOLVE overriding peer dependency
npm warn While resolving: react-qr-reader@2.2.1
npm warn Found: react@19.2.3
npm warn node_modules/react
npm warn   peer react@"*" from @keystonehq/sdk@0.19.2
npm warn   node_modules/@keystonehq/sdk
npm warn     @keystonehq/sdk@"^0.19.2" from @keystonehq/sol-keyring@0.20.0
npm warn     node_modules/@keystonehq/sol-keyring
npm warn   12 more (@react-native/virtualized-lists, ...)
npm warn
npm warn Could not resolve dependency:
npm warn peer react@"~16" from react-qr-reader@2.2.1
npm warn node_modules/@keystonehq/sdk/node_modules/react-qr-reader
npm warn   react-qr-reader@"^2.2.1" from @keystonehq/sdk@0.19.2
npm warn   node_modules/@keystonehq/sdk
npm warn
npm warn Conflicting peer dependency: react@16.14.0
npm warn node_modules/react
npm warn   peer react@"~16" from react-qr-reader@2.2.1
npm warn   node_modules/@keystonehq/sdk/node_modules/react-qr-reader
npm warn     react-qr-reader@"^2.2.1" from @keystonehq/sdk@0.19.2
npm warn     node_modules/@keystonehq/sdk
npm warn ERESOLVE overriding peer dependency
npm warn While resolving: react-qr-reader@2.2.1
npm warn Found: react-dom@19.2.3
npm warn node_modules/react-dom
npm warn   peer react-dom@"*" from @keystonehq/sdk@0.19.2
npm warn   node_modules/@keystonehq/sdk
npm warn     @keystonehq/sdk@"^0.19.2" from @keystonehq/sol-keyring@0.20.0
npm warn     node_modules/@keystonehq/sol-keyring
npm warn   4 more (next, react-modal, the root project, @solana/wallet-adapter-react-ui)
npm warn
npm warn Could not resolve dependency:
npm warn peer react-dom@"~16" from react-qr-reader@2.2.1
npm warn node_modules/@keystonehq/sdk/node_modules/react-qr-reader
npm warn   react-qr-reader@"^2.2.1" from @keystonehq/sdk@0.19.2
npm warn   node_modules/@keystonehq/sdk
npm warn
npm warn Conflicting peer dependency: react-dom@16.14.0
npm warn node_modules/react-dom
npm warn   peer react-dom@"~16" from react-qr-reader@2.2.1
npm warn   node_modules/@keystonehq/sdk/node_modules/react-qr-reader
npm warn     react-qr-reader@"^2.2.1" from @keystonehq/sdk@0.19.2
npm warn     node_modules/@keystonehq/sdk
npm warn ERESOLVE overriding peer dependency
npm warn While resolving: use-sync-external-store@1.2.0
npm warn Found: react@19.2.3
npm warn node_modules/react
npm warn   peer react@"*" from @keystonehq/sdk@0.19.2
npm warn   node_modules/@keystonehq/sdk
npm warn     @keystonehq/sdk@"^0.19.2" from @keystonehq/sol-keyring@0.20.0
npm warn     node_modules/@keystonehq/sol-keyring
npm warn   12 more (@react-native/virtualized-lists, ...)
npm warn
npm warn Could not resolve dependency:
npm warn peer react@"^16.8.0 || ^17.0.0 || ^18.0.0" from use-sync-external-store@1.2.0
npm warn node_modules/valtio/node_modules/use-sync-external-store
npm warn   use-sync-external-store@"1.2.0" from valtio@1.13.2
npm warn   node_modules/valtio
npm warn
npm warn Conflicting peer dependency: react@18.3.1
npm warn node_modules/react
npm warn   peer react@"^16.8.0 || ^17.0.0 || ^18.0.0" from use-sync-external-store@1.2.0
npm warn   node_modules/valtio/node_modules/use-sync-external-store
npm warn     use-sync-external-store@"1.2.0" from valtio@1.13.2
npm warn     node_modules/valtio

up to date, audited 1418 packages in 58s

248 packages are looking for funding
  run `npm fund` for details
```