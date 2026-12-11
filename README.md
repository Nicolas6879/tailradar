<p align="left">
  <img src="./docs/tailradar-logo.svg" alt="TailRadar Logo" width="440" />
</p>

# TailRadar v2.5 — 5-Step Autonomous Solana Long-Tail Agent, On-Chain Rug Shield, SPL/Token-2022 Wallet Scanner & 8-Tool Live MCP Server

[![CI — TailRadar Tests](https://github.com/Nicolas6879/tailradar/actions/workflows/ci.yml/badge.svg)](https://github.com/Nicolas6879/tailradar/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Terminal-Vercel%20Production-0D9468)](https://nglabs-tailradar.vercel.app)
[![MCP Server](https://img.shields.io/badge/MCP%20Server-8%20Live%20Tools-111315)](https://nglabs-tailradar.vercel.app/api/mcp)
[![Tests](https://img.shields.io/badge/Automated%20Tests-26%2F26%20Passing-0D9468)](./tests)
[![Attribution](https://img.shields.io/badge/Data%20by-CoinGecko%20API-8DC63F)](https://www.coingecko.com/en/api)

> **Built for "Long Tail: A CoinGecko API Hackathon on Solana" (Superteam Earn · AI Agents Track)**
> **Live Production App:** https://nglabs-tailradar.vercel.app
> **Live HTTP MCP Endpoint:** `POST https://nglabs-tailradar.vercel.app/api/mcp`
> **Agent Directory:** https://nglabs-tailradar.vercel.app/llms.txt
> **Data by CoinGecko API**

---

## Live Product Preview

### 1. 5-Step Autonomous Agent, On-Chain Rug Shield, 24h OHLCV & Auto-Verified 1 SOL Jupiter Quotes
> Every agent mission chains **5 verifiable steps in <100 ms**: CoinGecko Onchain ingestion → Solana Mainnet Slot/TPS → quantitative risk guardrails → batched Solana RPC Mint/Freeze/Token-2022 Rug Shield + automatic `1 SOL` Jupiter slippage verification → grounded execution memo. Click **24h OHLCV Audit** on any card for real peak-to-current drawdown & hourly volatility.

![TailRadar v2.5 Autonomous Agent, On-Chain Rug Shield and Live Jupiter Quote](./docs/screenshot-agent-jupiter.png)

> Live dual-program **SPL + Token-2022 Wallet Risk Scanner** (scanning `3,811 SPL + 434 Token-2022` accounts, USD-ranking up to 90 CoinGecko-enriched tokens) and **8-Tool Interactive MCP Playground** are live directly below at [https://nglabs-tailradar.vercel.app](https://nglabs-tailradar.vercel.app).

---

## The Problem

Most Solana dashboards and AI trading assistants only track top-20 tokens—or hallucinate narratives on emerging DEX pairs without checking on-chain contract permissions or real execution depth. When autonomous agents or traders venture into Solana's **long tail**, they routinely get burned by:
- **Hidden On-Chain Rug Permissions:** Active **Mint Authority** (infinite supply dilution), active **Freeze Authority** (honeypot locking buyer wallets), or **Token-2022 Permanent Delegate / high Transfer Fees** invisible in price charts alone.
- **Thin-Liquidity & Slippage Traps (`<$25k` reserves):** A single `1 SOL` swap suffers brutal price impact or zero exit liquidity.
- **Pump-and-Dump Wicks & Distribution Reversals:** A token still shows `+20%` on 24h change while already down `-35%` from its 24h OHLCV peak and losing 1h buyer flow.
- **Spam-Polluted Multi-Program Wallets:** Active Solana wallets hold thousands of legacy SPL + Token-2022 accounts where naive scanners get drowned by spam dust instead of surfacing real USD risk.

## How TailRadar v2.5 Solves It (100% Grounded — Zero Hallucinations)

1. **5-Step Chained Autonomous Due-Diligence Agent (`/api/agent`):**
   Ingests live Solana trending & fresh DEX pools via **CoinGecko Onchain API** (automatically upgrading to official `pro-api.coingecko.com/api/v3/onchain/networks/solana` when `COINGECKO_API_KEY` + `COINGECKO_PRO=true` is configured), verifies Solana Mainnet Slot/TPS, enforces guardrails, **autonomously runs batched Solana RPC `getMultipleAccounts` contract checks + live `1 SOL` Jupiter quotes** on top picks, and **automatically penalizes/blocks (`BLOCKED_ONCHAIN_RUG_RISK` / `BLOCKED_SLIPPAGE`)** any pool with active Freeze/Mint authority, Permanent Delegate, or `>=3%` slippage!
2. **Live On-Chain Rug Shield & 24h OHLCV Drawdown Analyzer (`/api/security`):**
   Inspects SPL & Token-2022 mint accounts directly on Solana Mainnet RPC (distinguishing regulated issuers like `USDC`/`USDT`/`PYUSD` from unverified memecoin rug risks!) and pulls live 24h hourly OHLCV candles from CoinGecko Onchain API to compute peak-to-current drawdown %, realized hourly volatility %, 6h volume share, and `PUMP_DUMP_WICK` detection.
3. **Dual-Program SPL + Token-2022 Wallet Risk Scanner (`/api/wallet`):**
   Queries both `SPL_TOKEN_PROGRAM` and `TOKEN_2022_PROGRAM` in parallel, prioritizes major Solana mints + balanced unit buckets so spam dust never crowds out real holdings, batch-enriches up to **90 tokens** in 3 parallel CoinGecko Multi-Token chunks, and ranks strictly by real USD value.
4. **Spec-Compliant 8-Tool HTTP JSON-RPC 2.0 MCP Server (`/api/mcp`):**
   Supports `initialize`, `notifications/initialized` (`204`), `ping`, `tools/list`, and `tools/call` across **8 live Solana + CoinGecko tools**—ready for Claude Desktop, Cursor, Antigravity, or custom Solana trading agents.

---

## 30-Second Judge Verification Guide

Test every live capability directly on production (`https://nglabs-tailradar.vercel.app`):

```bash
# 1. Discover all 8 live MCP tools (JSON-RPC 2.0)
curl -X POST https://nglabs-tailradar.vercel.app/api/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'

# 2. Run the 5-step chained autonomous agent (with On-Chain Rug Shield + Auto 1 SOL Jupiter Quotes)
curl -X POST https://nglabs-tailradar.vercel.app/api/agent \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Find low risk organic Solana long-tail pools min liquidity $50,000"}'

# 3. Audit on-chain SPL/Token-2022 Mint & Freeze Authorities + 24h OHLCV Drawdown
curl "https://nglabs-tailradar.vercel.app/api/security?mint=JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN"

# 4. Audit a real Solana wallet's SPL + Token-2022 portfolio (90-mint USD-ranked)
curl "https://nglabs-tailradar.vercel.app/api/wallet?address=5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9"

# 5. Simulate a live 1 SOL -> JUP Jupiter swap route & price impact guardrail
curl "https://nglabs-tailradar.vercel.app/api/quote?mint=JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN&sol=1"
```

---

## Architecture

![TailRadar System Architecture](./docs/tailradar-architecture.svg)

### 5-Step Autonomous Agent & MCP Execution Flow

```mermaid
sequenceDiagram
    participant User as Trader / AI Agent (Claude · Cursor)
    participant MCP as TailRadar v2.5 (/api/agent · /api/security · /api/mcp)
    participant CG as CoinGecko Onchain & Markets API
    participant SOL as Solana Mainnet RPC (SPL + Token-2022)
    participant JUP as Jupiter v1 Quote API

    User->>MCP: Natural-language mission, pool address, or Solana wallet
    par Step 1-2: Live Grounded Ingestion
        MCP->>CG: Fetch Solana trending/new pools, 24h OHLCV, or 90-mint multi-token batch
        MCP->>SOL: Fetch live Slot/TPS or SPL + Token-2022 wallet accounts
    end
    MCP->>MCP: Step 3: Compute TailScore (0-100), Hard Trap Caps & "Why Did It Move?"
    par Step 4: Autonomous On-Chain Verification Loop
        MCP->>SOL: Batched getMultipleAccounts -> Mint Auth / Freeze Auth / Token-2022 Extensions
        MCP->>JUP: Live 1 SOL -> SPL swap quote & priceImpactPct
    end
    MCP->>MCP: Step 5: Auto-downgrade Rug Risks / High Slippage & Re-rank Picks
    MCP-->>User: Approved/Blocked Verdicts, Rug Shield, OHLCV & MCP JSON-RPC ("Data by CoinGecko API")
```

---

## Transparent `TailScore™` & On-Chain Rug Shield Rubric

| Layer | Weight / Rule | What It Measures | Autonomous Override |
| :--- | :---: | :--- | :--- |
| **Liquidity Safety** | 0–30 | Pool USD reserves (`$500k+` max; `<$25k` flagged) | `<$25k` liquidity caps total score at **42** (`THIN_LIQUIDITY_TRAP`) |
| **Organic Velocity** | 0–25 | `24h Volume / Liquidity` turnover (`1x–25x` ideal) | `>60x` flagged as `EXTREME_TURNOVER_MANIA` |
| **Order-Flow Balance** | 0–25 | 24h & 1h buyer share (`buys / total txns`) | `<20` daily txns caps total score at **38** (`LOW_PARTICIPATION`) |
| **Valuation Discipline** | 0–20 | `FDV / Liquidity` ratio | `>80x` flagged as `HIGH_FDV_OVERHANG` |
| **Solana RPC Rug Shield** | Override | Mint Auth, Freeze Auth, Token-2022 Permanent Delegate & Transfer Fee | Active Freeze/Delegate caps score at **35** (`BLOCKED_ONCHAIN_RUG_RISK`); Active Mint caps at **55** |
| **Jupiter Execution Guard** | Override | Live `1 SOL` swap route hops & `priceImpactPct` | `>=3%` impact caps score at **52** (`BLOCKED_SLIPPAGE`); Clean route + Clean contract earns **+4** (`APPROVED_EXECUTION`) |

---

## Live HTTP MCP Server Reference (`POST /api/mcp` — 8 Tools)

| Tool Name | Purpose | Data Sources |
| :--- | :--- | :--- |
| `scan_solana_longtail` | Ranked Solana trending/new DEX pools with `TailScore` & `"Why Did It Move?"` | CoinGecko Onchain API |
| `detect_liquidity_traps` | Isolates thin-liquidity (`<$25k`) and high FDV overhang pools | CoinGecko Onchain API |
| `evaluate_pool_risk` | Full pool audit: `TailScore` + On-Chain Rug Shield + 24h OHLCV + `1 SOL` Jupiter quote | CoinGecko + Solana RPC + Jupiter |
| `inspect_token_security` | Direct Solana RPC check for Mint Auth, Freeze Auth, Token-2022 Permanent Delegate/Fees & Top-10 Holders | Solana Mainnet RPC |
| `get_pool_ohlcv_metrics` | 24h hourly OHLCV peak drawdown %, realized volatility & `PUMP_DUMP_WICK` detection | CoinGecko Onchain OHLCV API |
| `audit_solana_wallet` | Dual-program SPL + Token-2022 scan (up to 90 tokens USD-ranked) & exact trap exposure `$` | Solana RPC + CoinGecko Multi-Token |
| `get_jupiter_swap_quote` | Real-time `SOL → SPL` route hops, output amount & slippage guardrail | Jupiter Quote API + CoinGecko |
| `get_solana_network_pulse` | Real-time Solana mainnet slot height & live TPS | Solana Mainnet RPC |

### Claude / Cursor / Agent MCP Config

```json
{
  "mcpServers": {
    "tailradar_solana": {
      "url": "https://nglabs-tailradar.vercel.app/api/mcp",
      "transport": "http-jsonrpc"
    }
  }
}
```

---

## Running Automated Tests (`26/26` Passing — Zero External Dependencies)

```bash
npm test
```

- `tests/scoring.test.js` — `TailScore™` pillars, hard trap caps, `"Why Did It Move?"` regimes, fresh launch detection, null/`NaN` safety
- `tests/security_and_ohlcv.test.js` — SPL & Token-2022 Mint/Freeze/Permanent-Delegate/Transfer-Fee rug detection, regulated-issuer exemption (`USDC`), 24h OHLCV drawdown & pump-dump wick math, `applyOnchainVerification` auto-blocking, and CoinGecko Pro v3 Onchain routing
- `tests/wallet_and_quote.test.js` — Dual-program SPL + Token-2022 wallet scanning, 10B-unit spam dust immunity, duplicate account aggregation, empty wallet handling, Jupiter slippage guardrails, base58 validation
- `tests/api_and_mcp.test.js` — Fixed natural-language constraint parser (`"low risk"` + `"min liquidity $50,000"`), MCP lifecycle (`initialize`, `notifications/initialized` → `204`, `ping`, all 8 tools), `/api/security` validation, XSS escaping check, mandatory CoinGecko attribution & zero-leaked-key compliance check

---

## Security, Environment Variables & Attribution

- **Zero Exposed API Keys:** Works out-of-the-box with CoinGecko public & Onchain endpoints; optional server-side `COINGECKO_API_KEY` (and `COINGECKO_PRO="true"` to route to official `pro-api.coingecko.com/api/v3/onchain`) and `SOLANA_RPC_URL` are read strictly inside Vercel serverless functions and never shipped to the browser.
- **XSS-Safe UI:** All untrusted DEX pool names, symbols, and external API strings are HTML-escaped before rendering.
- **Attribution:** **Data by CoinGecko API** is prominently displayed across every UI screen, API payload, wallet audit, agent brief, and MCP response.
- *Informational & research tooling only — not financial advice.*
