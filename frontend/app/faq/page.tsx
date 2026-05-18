const faqSections = [
  {
    title: "Getting Started",
    items: [
      {
        q: "What is Purple Mango?",
        a: "Purple Mango is an NFT marketplace on Solana where you can mint, list, buy, and track NFTs. It is wallet-first and non-custodial, so you keep control of your assets.",
      },
      {
        q: "Which network does this app use?",
        a: "The app can run against localnet, devnet, or mainnet depending on your RPC configuration. You can check the current endpoint and cluster in the header.",
      },
      {
        q: "Which wallets are supported?",
        a: "Any wallet compatible with the Solana Wallet Adapter can be used. Phantom is commonly used in local development and testing.",
      },
    ],
  },
  {
    title: "Minting",
    items: [
      {
        q: "How do I mint an NFT?",
        a: "Go to Mint, fill in your metadata, and confirm the transaction in your wallet. Once confirmed on-chain, the NFT appears in your portfolio.",
      },
      {
        q: "Can I update metadata after minting?",
        a: "Some metadata fields may be immutable depending on how the mint and metadata authorities were configured. Treat mint metadata as permanent unless your collection setup explicitly allows updates.",
      },
      {
        q: "Why do images sometimes load slowly right after minting?",
        a: "Metadata and images may be fetched from IPFS or RPC-backed metadata accounts. Newly minted items can take a short time to propagate and cache.",
      },
    ],
  },
  {
    title: "Buying & Selling",
    items: [
      {
        q: "How do I list an NFT for sale?",
        a: "Go to Submit, enter your NFT mint address, choose a price, select a utility type, then approve the listing transaction in your wallet.",
      },
      {
        q: "How do I cancel a listing?",
        a: "In Portfolio under Listed, choose Cancel Listing and approve the cancellation transaction.",
      },
      {
        q: "What happens when I buy an NFT?",
        a: "Once the transaction confirms, ownership transfers on-chain and the purchase appears in your portfolio activity.",
      },
    ],
  },
  {
    title: "NFT Utility Types",
    items: [
      {
        q: "What is a Utility Type?",
        a: "A Utility Type categorizes the purpose or function of your NFT. When you submit an NFT for listing, you assign it one of three types to describe what it represents.",
      },
      {
        q: "What does Collectible mean?",
        a: "Collectible is a standard NFT created for digital art, memorabilia, or collectible items. It has no special rights or access privileges — it is purely owned and tradeable.",
      },
      {
        q: "What does Membership mean?",
        a: "Membership is an NFT that grants the holder access to exclusive benefits, communities, or services. It may represent a subscription, DAO membership, or gated community token.",
      },
      {
        q: "What does License mean?",
        a: "License is an NFT that represents usage rights, permissions, or intellectual property licensing. It may grant the right to use, modify, or redistribute digital or physical assets.",
      },
      {
        q: "Can I change the utility type after listing?",
        a: "Yes, but you must cancel the existing listing first. Go to Portfolio > Listed, click Cancel Listing, then wait a few seconds. Then go to Submit, enter the same mint address, pick a new utility type, and re-submit.",
      },
      {
        q: "What if I try to list an NFT that's already listed?",
        a: "You will see an error: 'This NFT is already listed.' Go to your Portfolio, find it under Listed, and click Cancel Listing. Wait a few seconds, then re-submit.",
      },
    ],
  },
  {
    title: "Transactions & Errors",
    items: [
      {
        q: "Why is my transaction pending?",
        a: "Network congestion, RPC load, or wallet retries can delay confirmation. Check the transaction signature on a Solana explorer for current status.",
      },
      {
        q: "Why did my transaction fail but still cost a fee?",
        a: "On Solana, failed transactions can still consume compute and therefore pay a network fee.",
      },
      {
        q: "Why does my portfolio not update instantly?",
        a: "UI data can be cached briefly while chain state finalizes. Refreshing or waiting a few seconds typically resolves this.",
      },
    ],
  },
  {
    title: "Security",
    items: [
      {
        q: "Is Purple Mango custodial?",
        a: "No. You sign actions with your own wallet and assets remain under your wallet control.",
      },
      {
        q: "How can I avoid scams?",
        a: "Verify mint addresses, avoid unknown links, and never share your seed phrase or private keys. Always review wallet transaction prompts before approving.",
      },
    ],
  },
];

export default function FAQPage() {
  return (
    <div className="container mx-auto px-4 py-12">
      <div className="mx-auto max-w-4xl">
        <h1 className="font-heading text-4xl font-bold text-white mb-3">FAQ</h1>
        <p className="text-muted mb-10">
          Quick answers about wallets, minting, listings, and transactions.
        </p>

        <div className="space-y-8">
          {faqSections.map((section) => (
            <section
              key={section.title}
              className="rounded-3xl border border-border-color bg-surface p-6"
            >
              <h2 className="font-heading text-2xl font-bold text-white mb-4">
                {section.title}
              </h2>

              <div className="space-y-3">
                {section.items.map((item) => (
                  <details
                    key={item.q}
                    className="group rounded-2xl border border-border-color/80 bg-background/30 p-4"
                  >
                    <summary className="cursor-pointer list-none font-medium text-white flex items-start justify-between gap-3">
                      <span>{item.q}</span>
                      <span className="text-secondary transition-transform group-open:rotate-45">
                        +
                      </span>
                    </summary>
                    <p className="mt-3 text-sm leading-6 text-muted">
                      {item.a}
                    </p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
