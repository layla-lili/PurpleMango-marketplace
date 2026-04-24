use anchor_lang::prelude::*;
use anchor_spl::token::{
    self, Mint, Token, TokenAccount, Transfer,
};

declare_id!("13TQcBMjXcNLNRvUZJGGGtrqcpZLNPMboXt5gadQAZNh"); 
// Note: Run `anchor build` and update this ID with the output of `anchor keys list` 
// if you want to deploy later, but for local tests, this default is fine.

#[program]
pub mod solana_nft_marketplace {
    use super::*;

    // Implementation order for this file:
    // 1) initialize_marketplace
    // 2) list_nft
    // 3) buy_nft
    // 4) cancel_listing
    // 5) events + stricter constraints + negative tests

    // TEMPLATE: initialize_marketplace
    pub fn initialize_marketplace(
        ctx: Context<InitializeMarketplace>,
        fee_basis_points: u16,
        treasury: Pubkey,
    ) -> Result<()> {
        require!(fee_basis_points <= 10_000, MarketplaceError::InvalidFeeBps);
        let marketplace = &mut ctx.accounts.marketplace;
        marketplace.authority = ctx.accounts.authority.key();
        marketplace.fee_basis_points = fee_basis_points;
        marketplace.treasury = treasury;
        marketplace.bump = ctx.bumps.marketplace;
        Ok(())
    }

    pub fn list_nft(ctx: Context<ListNFT>, price: u64) -> Result<()> {
        let listing = &mut ctx.accounts.listing;
        
        listing.seller = ctx.accounts.seller.key();
        listing.nft_mint = ctx.accounts.nft_mint.key();
        require!(price > 0, MarketplaceError::InvalidPrice);
        listing.price = price;
        listing.is_active = true;
        listing.bump = ctx.bumps.listing;
        emit!(NFTListed {
        mint: ctx.accounts.nft_mint.key(),
        seller: ctx.accounts.seller.key(),
        price,
        listing: ctx.accounts.listing.key(),
    });
        Ok(())
    }


    pub fn buy_nft(ctx: Context<BuyNFT>) -> Result<()> {
    let listing = &mut ctx.accounts.listing;
    let price = listing.price;

    // TODO (recommended hardening):
    // - require listing.seller == seller.key()
    require!(listing.seller == ctx.accounts.seller.key(), MarketplaceError::InvalidListingSeller);
    // - require listing.nft_mint == nft_mint.key()
    require!(listing.nft_mint == ctx.accounts.nft_mint.key(), MarketplaceError::ListingMintMismatch);
    // - add marketplace fee transfer once marketplace account is added

    // 1. Transfer SOL from buyer to seller
    let ix = anchor_lang::solana_program::system_instruction::transfer(
        &ctx.accounts.buyer.key(),
        &ctx.accounts.seller.key(),
        price,
    );
    anchor_lang::solana_program::program::invoke(
        &ix,
        &[
            ctx.accounts.buyer.to_account_info(),
            ctx.accounts.seller.to_account_info(),
            ctx.accounts.system_program.to_account_info(),
        ],
    )?;

    // 2. Transfer NFT Token from seller to buyer
    let cpi_accounts = Transfer {
        from: ctx.accounts.seller_token_account.to_account_info(),
        to: ctx.accounts.buyer_token_account.to_account_info(),
        authority: ctx.accounts.seller.to_account_info(),
    };
    
    // Note: We use the seller as the authority because the NFT is currently in their account
    let cpi_program = ctx.accounts.token_program.to_account_info();
    let cpi_ctx = CpiContext::new(cpi_program, cpi_accounts);
    token::transfer(cpi_ctx, 1)?;

    // 3. Close the listing
    listing.is_active = false;

    emit!(NFTSold {
        mint: ctx.accounts.nft_mint.key(),
        buyer: ctx.accounts.buyer.key(),
        seller: ctx.accounts.seller.key(),
        price,
    });

    Ok(())
}

    // TEMPLATE: cancel_listing
    pub fn cancel_listing(ctx: Context<CancelListing>) -> Result<()> {
        let listing = &mut ctx.accounts.listing;
        require!(listing.is_active, MarketplaceError::ListingInactive);
        require_keys_eq!(listing.seller, ctx.accounts.seller.key(), MarketplaceError::UnauthorizedCancel);
        listing.is_active = false;
        emit!(ListingCancelled { mint: listing.nft_mint, seller: listing.seller });
        Ok(())
    }

 

}



#[derive(Accounts)]
pub struct ListNFT<'info> {
    #[account(
        init, 
        payer = seller, 
        space = 8 + 32 + 32 + 8 + 1 + 1, // Anchor discriminator + seller + mint + price + bool + bump
        seeds = [b"listing", seller.key().as_ref(), nft_mint.key().as_ref()],
        bump
    )]
    pub listing: Account<'info, Listing>,
    
    #[account(mut)]
    pub seller: Signer<'info>,
    /// CHECK: We only use this account's key for the PDA seed, no other validation needed
    pub nft_mint: AccountInfo<'info>,
    
    pub system_program: Program<'info, System>,
}

#[account]
pub struct Listing {
    pub seller: Pubkey,
    pub nft_mint: Pubkey,
    pub price: u64,
    pub is_active: bool,
    pub bump: u8,
}

// TEMPLATE: Marketplace state account used by initialize_marketplace and buy_nft fees
#[account]
pub struct Marketplace {
    pub authority: Pubkey,
    pub fee_basis_points: u16,
    pub treasury: Pubkey,
    pub bump: u8,
}


#[derive(Accounts)]
pub struct InitializeMarketplace<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + 32 + 2 + 32 + 1,
        seeds = [b"marketplace"],
        bump
    )]
    pub marketplace: Account<'info, Marketplace>,

    #[account(mut)]
    pub authority: Signer<'info>,

    pub system_program: Program<'info, System>,
}


#[derive(Accounts)]
pub struct BuyNFT<'info> {
    #[account(
        mut,
        seeds = [b"listing", seller.key().as_ref(), nft_mint.key().as_ref()],
        bump = listing.bump,
        constraint = listing.is_active == true @ MarketplaceError::ListingInactive
    )]
    pub listing: Account<'info, Listing>,

    #[account(mut)]
    pub seller: SystemAccount<'info>,

    #[account(mut)]
    pub buyer: Signer<'info>,

    // pub nft_mint: Account<'info, token::Mint>,
    pub nft_mint: Account<'info, Mint>,

    #[account(
        mut,
        associated_token::mint = nft_mint,
        associated_token::authority = seller
    )]
    pub seller_token_account: Account<'info, TokenAccount>,

    #[account(
        init_if_needed,
        payer = buyer,
        associated_token::mint = nft_mint,
        associated_token::authority = buyer
    )]
    pub buyer_token_account: Account<'info, TokenAccount>,

    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, anchor_spl::associated_token::AssociatedToken>,
}


#[derive(Accounts)]
pub struct CancelListing<'info> {
    #[account(
        mut,
        seeds = [b"listing", seller.key().as_ref(), nft_mint.key().as_ref()],
        bump = listing.bump,
        constraint = listing.is_active == true @ MarketplaceError::ListingInactive,
        constraint = listing.seller == seller.key() @ MarketplaceError::UnauthorizedCancel
    )]
    pub listing: Account<'info, Listing>,

    #[account(mut)]
    pub seller: Signer<'info>,

    /// CHECK: Used only as a PDA seed and for event metadata; no data is read from this account.
    pub nft_mint: AccountInfo<'info>,
}


#[event]
pub struct ListingCancelled {
    pub mint: Pubkey,
    pub seller: Pubkey,
}


#[event]
pub struct NFTListed {
    pub mint: Pubkey,
    pub seller: Pubkey,
    pub price: u64,
    pub listing: Pubkey,
}


#[event]
pub struct NFTSold {
    pub mint: Pubkey,
    pub buyer: Pubkey,
    pub seller: Pubkey,
    pub price: u64,
}


#[error_code]
pub enum MarketplaceError {
    #[msg("Price must be greater than 0")]
    InvalidPrice,
    #[msg("Listing is not active")]
    ListingInactive,
    #[msg("Invalid marketplace fee basis points")]
    InvalidFeeBps,
    #[msg("Only the lister can cancel this listing")]
    UnauthorizedCancel,
    #[msg("Listing seller does not match provided seller account")]
    InvalidListingSeller,
    #[msg("Listing mint does not match provided mint account")]
    ListingMintMismatch,
}