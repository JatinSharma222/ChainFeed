// program/programs/chain_feed/src/lib.rs
// ChainFeed — stores post content directly onchain (max 280 chars).

use anchor_lang::prelude::*;
use anchor_lang::system_program;

declare_id!("A9daPf2n1AxdRVx86TEVMAJCcvtPzqEnnMNBe23TXbwi");

const STAKE_AMOUNT: u64  = 1_000_000;
const SPAM_THRESHOLD: u8 = 3;
const MAX_CONTENT_LEN: usize = 280;
const TREASURY: &str = "D2Lf1YPGLDLKBpm6h5tWGYmkxVs7ArDLudGqCzDrxaeR";

#[program]
pub mod chain_feed {
    use super::*;

    /// Stake 0.001 SOL and store post content directly onchain.
    pub fn stake_and_post(
        ctx: Context<StakeAndPost>,
        content: String,
        timestamp: i64,
    ) -> Result<()> {
        require!(
            !content.is_empty() && content.len() <= MAX_CONTENT_LEN,
            ChainFeedError::InvalidContent
        );

        let cpi_ctx = CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.author.to_account_info(),
                to:   ctx.accounts.post_account.to_account_info(),
            },
        );
        system_program::transfer(cpi_ctx, STAKE_AMOUNT)?;

        let post = &mut ctx.accounts.post_account;
        post.author        = ctx.accounts.author.key();
        post.content       = content;
        post.timestamp     = timestamp;
        post.stake_amount  = STAKE_AMOUNT;
        post.tips_received = 0;
        post.spam_count    = 0;
        post.is_removed    = false;
        post.bump          = ctx.bumps.post_account;

        msg!("Post created onchain.");
        Ok(())
    }

    /// Tip the post author. Records tip for Trending sort.
    pub fn tip_post(ctx: Context<TipPost>, amount_lamports: u64) -> Result<()> {
        require!(!ctx.accounts.post_account.is_removed, ChainFeedError::PostRemoved);
        require!(amount_lamports > 0, ChainFeedError::ZeroTip);

        let cpi_ctx = CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.tipper.to_account_info(),
                to:   ctx.accounts.author.to_account_info(),
            },
        );
        system_program::transfer(cpi_ctx, amount_lamports)?;

        ctx.accounts.post_account.tips_received = ctx
            .accounts
            .post_account
            .tips_received
            .checked_add(amount_lamports)
            .ok_or(ChainFeedError::Overflow)?;

        Ok(())
    }

    /// Report spam. At 3 reports, slash stake to treasury.
    pub fn report_spam(ctx: Context<ReportSpam>) -> Result<()> {
        require!(!ctx.accounts.post_account.is_removed, ChainFeedError::PostRemoved);

        ctx.accounts.post_account.spam_count = ctx
            .accounts
            .post_account
            .spam_count
            .checked_add(1)
            .ok_or(ChainFeedError::Overflow)?;

        if ctx.accounts.post_account.spam_count >= SPAM_THRESHOLD {
            ctx.accounts.post_account.is_removed = true;

            // Copy values out of the post_account borrow before CPI
            let author_key = ctx.accounts.post_account.author;
            let timestamp  = ctx.accounts.post_account.timestamp;
            let bump       = ctx.accounts.post_account.bump;
            let slash_amt  = ctx.accounts.post_account.stake_amount;

            // All temporaries bound to named variables so they outlive the CPI call
            let ts_bytes   = timestamp.to_le_bytes();
            let bump_arr   = [bump];
            let inner: &[&[u8]] = &[b"post", author_key.as_ref(), &ts_bytes, &bump_arr];
            let signer_seeds: &[&[&[u8]]] = &[inner];

            let cpi_ctx = CpiContext::new_with_signer(
                ctx.accounts.system_program.to_account_info(),
                system_program::Transfer {
                    from: ctx.accounts.post_account.to_account_info(),
                    to:   ctx.accounts.treasury.to_account_info(),
                },
                signer_seeds,
            );
            system_program::transfer(cpi_ctx, slash_amt)?;
            msg!("Stake slashed to treasury.");
        }

        Ok(())
    }
}

// ─── Account ──────────────────────────────────────────────────────────────────

#[account]
pub struct PostAccount {
    pub author:        Pubkey,  // 32
    pub content:       String,  // 4 + 280
    pub timestamp:     i64,     // 8
    pub stake_amount:  u64,     // 8
    pub tips_received: u64,     // 8
    pub spam_count:    u8,      // 1
    pub is_removed:    bool,    // 1
    pub bump:          u8,      // 1
}

impl PostAccount {
    pub const SPACE: usize = 8 + 32 + (4 + 280) + 8 + 8 + 8 + 1 + 1 + 1;
}

// ─── Contexts ─────────────────────────────────────────────────────────────────

#[derive(Accounts)]
#[instruction(content: String, timestamp: i64)]
pub struct StakeAndPost<'info> {
    #[account(mut)]
    pub author: Signer<'info>,

    #[account(
        init,
        payer = author,
        space = PostAccount::SPACE,
        seeds = [b"post", author.key().as_ref(), &timestamp.to_le_bytes()],
        bump,
    )]
    pub post_account: Account<'info, PostAccount>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct TipPost<'info> {
    #[account(mut)]
    pub tipper: Signer<'info>,

    /// CHECK: SOL transfer only — verified against post_account.author.
    #[account(mut, constraint = author.key() == post_account.author @ ChainFeedError::WrongAuthor)]
    pub author: UncheckedAccount<'info>,

    #[account(mut)]
    pub post_account: Account<'info, PostAccount>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ReportSpam<'info> {
    #[account(mut)]
    pub reporter: Signer<'info>,

    #[account(mut)]
    pub post_account: Account<'info, PostAccount>,

    /// CHECK: SOL transfer only — verified by address constraint.
    #[account(mut, constraint = treasury.key().to_string() == TREASURY @ ChainFeedError::WrongTreasury)]
    pub treasury: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

// ─── Errors ───────────────────────────────────────────────────────────────────

#[error_code]
pub enum ChainFeedError {
    #[msg("Content must be 1-280 characters.")]
    InvalidContent,
    #[msg("This post has been removed by the community.")]
    PostRemoved,
    #[msg("Tip amount must be greater than zero.")]
    ZeroTip,
    #[msg("Author account does not match the post record.")]
    WrongAuthor,
    #[msg("Treasury account does not match the program constant.")]
    WrongTreasury,
    #[msg("Arithmetic overflow.")]
    Overflow,
}