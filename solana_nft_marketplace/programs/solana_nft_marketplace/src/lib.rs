use anchor_lang::prelude::*;
use anchor_spl::token::{
    self, CloseAccount, Mint, Token, TokenAccount, Transfer,
};

declare_id!("Dn1rNLeSKJqJba5rqRmDKhpJLFt3NUuk3ZCx3FYnTWRS"); 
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

        // Move NFT into PDA-controlled escrow so seller cannot transfer it away after listing.
        let cpi_program = ctx.accounts.token_program.to_account_info();
        let cpi_accounts = Transfer {
            from: ctx.accounts.seller_token_account.to_account_info(),
            to: ctx.accounts.escrow_token_account.to_account_info(),
            authority: ctx.accounts.seller.to_account_info(),
        };
        token::transfer(CpiContext::new(cpi_program, cpi_accounts), 1)?;

        emit!(NFTListed {
        mint: ctx.accounts.nft_mint.key(),
        seller: ctx.accounts.seller.key(),
        price,
        listing: ctx.accounts.listing.key(),
    });
        Ok(())
    }


    pub fn buy_nft(ctx: Context<BuyNFT>) -> Result<()> {
        let price = ctx.accounts.listing.price;
        let marketplace = &ctx.accounts.marketplace;

        // Seller cannot buy their own NFT
        require_keys_neq!(
            ctx.accounts.buyer.key(),
            ctx.accounts.seller.key(),
            MarketplaceError::SellerCannotBuyOwn
        );

        // Note: seller and nft_mint are validated implicitly via PDA seed derivation.
        // If either is wrong, the listing account will not be found and the tx fails.
        // require!(
        //     ctx.accounts.listing.seller == ctx.accounts.seller.key(),
        //     MarketplaceError::InvalidListingSeller
        // );
        // require!(
        //     ctx.accounts.listing.nft_mint == ctx.accounts.nft_mint.key(),
        //     MarketplaceError::ListingMintMismatch
        // );

        let fee = price
            .checked_mul(marketplace.fee_basis_points as u64)
            .ok_or(MarketplaceError::MathOverflow)?
            .checked_div(10_000)
            .ok_or(MarketplaceError::MathOverflow)?;
        let seller_proceeds = price
            .checked_sub(fee)
            .ok_or(MarketplaceError::MathOverflow)?;

        // Transfer marketplace fee to treasury.
        let fee_ix = anchor_lang::solana_program::system_instruction::transfer(
            &ctx.accounts.buyer.key(),
            &ctx.accounts.treasury.key(),
            fee,
        );
        anchor_lang::solana_program::program::invoke(
            &fee_ix,
            &[
                ctx.accounts.buyer.to_account_info(),
                ctx.accounts.treasury.to_account_info(),
                ctx.accounts.system_program.to_account_info(),
            ],
        )?;

        // Transfer remaining proceeds to seller.
        let seller_ix = anchor_lang::solana_program::system_instruction::transfer(
            &ctx.accounts.buyer.key(),
            &ctx.accounts.seller.key(),
            seller_proceeds,
        );
        anchor_lang::solana_program::program::invoke(
            &seller_ix,
            &[
                ctx.accounts.buyer.to_account_info(),
                ctx.accounts.seller.to_account_info(),
                ctx.accounts.system_program.to_account_info(),
            ],
        )?;

        // Transfer NFT from escrow PDA ATA to buyer ATA.
        let seller_key = ctx.accounts.seller.key();
        let nft_mint_key = ctx.accounts.nft_mint.key();
        let listing_bump = ctx.accounts.listing.bump;
        let seeds = &[
            b"listing",
            seller_key.as_ref(),
            nft_mint_key.as_ref(),
            &[listing_bump],
        ];
        let signer_seeds = &[&seeds[..]];

        let cpi_program = ctx.accounts.token_program.to_account_info();
        let cpi_ctx = CpiContext::new_with_signer(
            cpi_program,
            Transfer {
                from: ctx.accounts.escrow_token_account.to_account_info(),
                to: ctx.accounts.buyer_token_account.to_account_info(),
                authority: ctx.accounts.listing.to_account_info(),
            },
            signer_seeds,
        );
        token::transfer(cpi_ctx, 1)?;

        // Close escrow ATA to reclaim rent.
        let close_ctx = CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            CloseAccount {
                account: ctx.accounts.escrow_token_account.to_account_info(),
                destination: ctx.accounts.seller.to_account_info(),
                authority: ctx.accounts.listing.to_account_info(),
            },
            signer_seeds,
        );
        token::close_account(close_ctx)?;

        ctx.accounts.listing.is_active = false;

        emit!(NFTSold {
            mint: ctx.accounts.nft_mint.key(),
            buyer: ctx.accounts.buyer.key(),
            seller: ctx.accounts.seller.key(),
            price,
            listing: ctx.accounts.listing.key(),
        });

        Ok(())
    }

    // TEMPLATE: cancel_listing
    pub fn cancel_listing(ctx: Context<CancelListing>) -> Result<()> {
        require!(ctx.accounts.listing.is_active, MarketplaceError::ListingInactive);
        require_keys_eq!(
            ctx.accounts.listing.seller,
            ctx.accounts.seller.key(),
            MarketplaceError::UnauthorizedCancel
        );

        // Return NFT from escrow back to seller ATA.
        let seller_key = ctx.accounts.seller.key();
        let nft_mint_key = ctx.accounts.nft_mint.key();
        let listing_bump = ctx.accounts.listing.bump;
        let seeds = &[
            b"listing",
            seller_key.as_ref(),
            nft_mint_key.as_ref(),
            &[listing_bump],
        ];
        let signer_seeds = &[&seeds[..]];

        let cpi_program = ctx.accounts.token_program.to_account_info();
        let transfer_ctx = CpiContext::new_with_signer(
            cpi_program,
            Transfer {
                from: ctx.accounts.escrow_token_account.to_account_info(),
                to: ctx.accounts.seller_token_account.to_account_info(),
                authority: ctx.accounts.listing.to_account_info(),
            },
            signer_seeds,
        );
        token::transfer(transfer_ctx, 1)?;

        // Close escrow ATA to reclaim rent.
        let close_ctx = CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            CloseAccount {
                account: ctx.accounts.escrow_token_account.to_account_info(),
                destination: ctx.accounts.seller.to_account_info(),
                authority: ctx.accounts.listing.to_account_info(),
            },
            signer_seeds,
        );
        token::close_account(close_ctx)?;

        ctx.accounts.listing.is_active = false;
        emit!(ListingCancelled {
            mint: ctx.accounts.listing.nft_mint,
            seller: ctx.accounts.listing.seller,
            listing: ctx.accounts.listing.key(),
        });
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

    pub nft_mint: Account<'info, Mint>,

    #[account(
        mut,
        associated_token::mint = nft_mint,
        associated_token::authority = seller
    )]
    pub seller_token_account: Account<'info, TokenAccount>,

    #[account(
        init,
        payer = seller,
        associated_token::mint = nft_mint,
        associated_token::authority = listing,
    )]
    pub escrow_token_account: Account<'info, TokenAccount>,
    
    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, anchor_spl::associated_token::AssociatedToken>,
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
        close = seller,
        seeds = [b"listing", seller.key().as_ref(), nft_mint.key().as_ref()],
        bump = listing.bump,
        constraint = listing.is_active == true @ MarketplaceError::ListingInactive
    )]
    pub listing: Account<'info, Listing>,

    #[account(mut)]
    pub seller: SystemAccount<'info>,

    #[account(mut)]
    pub buyer: Signer<'info>,

    #[account(
        seeds = [b"marketplace"],
        bump = marketplace.bump,
    )]
    pub marketplace: Account<'info, Marketplace>,

    #[account(
        mut,
        constraint = treasury.key() == marketplace.treasury @ MarketplaceError::InvalidTreasury
    )]
    pub treasury: SystemAccount<'info>,

    // pub nft_mint: Account<'info, token::Mint>,
    pub nft_mint: Account<'info, Mint>,

    #[account(
        mut,
        associated_token::mint = nft_mint,
        associated_token::authority = listing
    )]
    pub escrow_token_account: Account<'info, TokenAccount>,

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
        close = seller,
        seeds = [b"listing", seller.key().as_ref(), nft_mint.key().as_ref()],
        bump = listing.bump,
        constraint = listing.is_active == true @ MarketplaceError::ListingInactive,
        constraint = listing.seller == seller.key() @ MarketplaceError::UnauthorizedCancel
    )]
    pub listing: Account<'info, Listing>,

    #[account(mut)]
    pub seller: Signer<'info>,

    pub nft_mint: Account<'info, Mint>,

    #[account(
        mut,
        associated_token::mint = nft_mint,
        associated_token::authority = seller
    )]
    pub seller_token_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        associated_token::mint = nft_mint,
        associated_token::authority = listing
    )]
    pub escrow_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
    pub associated_token_program: Program<'info, anchor_spl::associated_token::AssociatedToken>,
}



#[event]
pub struct ListingCancelled {
    pub mint: Pubkey,
    pub seller: Pubkey,
    pub listing: Pubkey,  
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
    pub listing: Pubkey,
}

#[event]
pub struct NFTMinted {
    pub mint: Pubkey,
    pub creator: Pubkey,
    pub metadata_uri: String,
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
    #[msg("Math overflow")]
    MathOverflow,
    #[msg("Treasury account does not match marketplace treasury")]
    InvalidTreasury,
    #[msg("Seller cannot buy their own NFT")]
    SellerCannotBuyOwn,
}