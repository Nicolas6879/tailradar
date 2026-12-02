<p align="left">
  <img src="./docs/tailradar-logo.svg" alt="TailRadar Logo" width="440" />
</p>

# TailRadar v2 — Autonomous Solana Long-Tail Agent, SPL Wallet Auditor & Live MCP Server

[![CI — TailRadar Tests](https://github.com/Nicolas6879/tailradar/actions/workflows/ci.yml/badge.svg)](https://github.com/Nicolas6879/tailradar/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Terminal-Vercel%20Production-0D9468)](https://nglabs-tailradar.vercel.app)
[![MCP Server](https://img.shields.io/badge/MCP%20Server-6%20Live%20Tools-111315)](https://nglabs-tailradar.vercel.app/api/mcp)
[![Attribution](https://img.shields.io/badge/Data%20by-CoinGecko%20API-8DC63F)](https://www.coingecko.com/en/api)

> **Built for "Long Tail: A CoinGecko API Hackathon on Solana" (Superteam Earn · AI Agents Track)**
> **Live Production App:** https://nglabs-tailradar.vercel.app
> **Live HTTP MCP Endpoint:** `POST https://nglabs-tailradar.vercel.app/api/mcp`
> **Agent Directory:** https://nglabs-tailradar.vercel.app/llms.txt
> **Data by CoinGecko API**

---

## Live Product Preview

### 1. Autonomous "Why Did It Move?" Agent & Live Jupiter 1 SOL Slippage Guardrail
> 4-step grounded reasoning trace (`37 ms`), quantitative `TailScore™` verdicts, causal market regime detection (`STEADY ROTATION`, `DISTRIBUTION REVERSAL`), and live `1 SOL → Token` Jupiter route simulation (`CLEAN_ROUTE` / `0.242%` impact).

![TailRadar v2 Autonomous Agent and Live Jupiter Quote](./docs/screenshot-agent-jupiter.png)

### 2. Live Solana Mainnet SPL Wallet Risk Scanner & Long-Tail Screener
> Direct Solana Mainnet RPC SPL account scan enriched via CoinGecko Onchain Multi-Token API—flagging thin-liquidity / illiquid exit traps with 1-click Jupiter exit routes, alongside the live Solana pool screener.

![TailRadar v2 Live Solana Wallet Risk Scanner and Screener](./docs/screenshot-wallet-screener.png)

---

## The Problem

Most Solana dashboards and AI trading assistants only track top-20 tokens—or hallucinate narratives on emerging DEX pairs without checking liquidity depth. When autonomous agents or traders venture into Solana's **long tail** (thousands of newly launched and trending DEX pools), they routinely get caught in:
- **Thin-liquidity traps (`<$25k` reserves)** where a single swap causes massive slippage,
- **Distribution reversals** where a token is still `+40%` on the 24h chart while hourly sellers have already taken over,
- **FDV overhang traps** where fully diluted valuation exceeds pool liquidity by `>80x`, and
- **Hidden long-tail risk inside existing Solana wallets** holding dozens of SPL tokens.

## How TailRadar v2 Solves It (100% Grounded — Zero Hallucinations)

1. **Grounded "Why Did It Move?" & Quantitative `TailScore™` Engine (`/api/radar`, `/api/agent`):**
   Ingests live Solana trending pools, newly launched DEX pools, and Solana ecosystem markets via **CoinGecko Onchain & Markets API**, verifies live **Solana Mainnet slot & TPS**, and computes a transparent 100-point risk score + causal regime (`ORGANIC_BREAKOUT`, `THIN_LIQUIDITY_SPIKE`, `DISTRIBUTION_REVERSAL`, `DIP_ACCUMULATION`, `HIGH_TURNOVER_MANIA`).
2. **Live Solana Mainnet SPL Wallet Risk Auditor (`/api/wallet`):**
   Reads any Solana wallet's real SPL token accounts directly from **Solana Mainnet RPC (`getTokenAccountsByOwner` + `getBalance`)**, aggregates duplicate accounts, batch-enriches holdings via **CoinGecko Onchain Multi-Token API**, flags exact dollar exposure to thin-liquidity/illiquid traps, and surfaces 1-click **Jupiter** exit routes.
3. **Live Jupiter v1 Swap Impact Guardrail (`/api/quote`):**
   Simulates live `1 SOL → Token` swaps via **Jupiter's Quote API** right inside every pool card and MCP tool—verifying real DEX route hops (`Raydium`, `Orca`, `Meteora`, `PumpSwap`), exact output amount, and slippage guardrail (`CLEAN_ROUTE` / `MODERATE_SLIPPAGE` / `HIGH_SLIPPAGE_ABORT`).
4. **6-Tool HTTP JSON-RPC 2.0 MCP Server (`/api/mcp`):**
   Plug directly into Claude Desktop, Cursor, Antigravity, or custom autonomous Solana trading bots.

---

## 30-Second Judge Verification Guide

Test every live capability directly on production (`https://nglabs-tailradar.vercel.app`):

1. **UI Walkthrough:** Open https://nglabs-tailradar.vercel.app — notice live Solana Mainnet Slot + TPS + **"Data by CoinGecko API"** badge, click **"Detect Liquidity Traps"**, then click **"Simulate 1 SOL Quote"** inside any pool card, then scroll to **Live Solana Wallet Long-Tail Risk Scanner** and click **"Audit SPL Holdings"**.
2. **Live `curl` Checks:**
```bash
# 1. Discover all 6 live MCP tools (JSON-RPC 2.0)
curl -X POST https://nglabs-tailradar.vercel.app/api/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'

# 2. Audit a real Solana wallet's SPL long-tail liquidity trap exposure
curl "https://nglabs-tailradar.vercel.app/api/wallet?address=5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9"

# 3. Simulate a live 1 SOL -> JUP Jupiter swap route & price impact guardrail
curl "https://nglabs-tailradar.vercel.app/api/quote?mint=JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN&sol=1"

# 4. Run the 4-step autonomous research agent
curl -X POST https://nglabs-tailradar.vercel.app/api/agent \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Find organic Solana long-tail pools above $100k liquidity with >53% buy pressure"}'
```

---

## Architecture

![TailRadar v2 System Architecture](./docs/tailradar-architecture.svg)

### Autonomous Agent & MCP Execution Flow

```mermaid
sequenceDiagram
    participant User as Trader / AI Agent (Claude · Cursor)
    participant MCP as TailRadar (/api/agent & /api/mcp)
    participant CG as CoinGecko Onchain & Markets API
    participant SOL as Solana Mainnet RPC
    participant JUP as Jupiter v1 Quote API

    User->>MCP: Query long-tail pools or Solana wallet address
    par Live Grounded Data Ingestion
        MCP->>CG: Fetch Solana trending/new pools or batch 30 SPL mints
        MCP->>SOL: Fetch live slot, TPS & SPL token accounts
    end
    MCP->>MCP: Compute TailScore (0-100), Hard Trap Caps & "Why Did It Move?"
    MCP->>JUP: Simulate 1 SOL -> SPL swap route & priceImpactPct
    JUP-->>MCP: Route DEX hops + exact output + slippage guardrail
    MCP-->>User: Grounded Verdicts, Wallet Trap Exposure & MCP JSON-RPC Response ("Data by CoinGecko API")
```

---

## Transparent `TailScore™` Rubric (0–100)

| Pillar | Weight | What It Measures | Hard Guardrail |
| :--- | :---: | :--- | :--- |
| **Liquidity Safety** | 0–30 | Pool USD reserves (`$500k+` max; `<$25k` flagged) | `<$25k` liquidity caps total score at **42** (`THIN_LIQUIDITY_TRAP`) |
| **Organic Velocity** | 0–25 | `24h Volume / Liquidity` turnover (sweet spot `1x–25x`) | `>60x` flagged as `EXTREME_TURNOVER_MANIA` |
| **Order-Flow Balance** | 0–25 | 24h & 1h buyer share (`buys / total txns`) | `<20` daily txns caps total score at **38** (`LOW_PARTICIPATION`) |
| **Valuation Discipline** | 0–20 | `FDV / Liquidity` ratio | `>80x` flagged as `HIGH_FDV_OVERHANG` |

---

## Live HTTP MCP Server Reference (`POST /api/mcp`)

| Tool Name | Purpose | Data Sources |
| :--- | :--- | :--- |
| `scan_solana_longtail` | Ranked Solana trending/new DEX pools with `TailScore` & `"Why Did It Move?"` | CoinGecko Onchain API |
| `detect_liquidity_traps` | Isolates thin-liquidity (`<$25k`) and high FDV overhang pools | CoinGecko Onchain API |
| `evaluate_pool_risk` | Direct pool lookup + grounded causal memo + live `1 SOL` Jupiter quote | CoinGecko + Jupiter API |
| `audit_solana_wallet` | Reads live SPL holdings & calculates exact trap exposure USD | Solana RPC + CoinGecko Multi-Token |
| `get_jupiter_swap_quote` | Real-time SOL → SPL route hops, output amount & slippage guardrail | Jupiter Quote API + CoinGecko |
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

## Running Automated Tests (`node:test` — Zero External Dependencies)

TailRadar ships with a deterministic automated test suite covering common flows, boundary/edge cases (`NaN`, null fields, 0 SPL wallets, duplicate SPL account aggregation, SOL-to-SOL quote guard, negative/huge SOL clamping, malformed JSON-RPC 2.0 payloads), and hackathon security/attribution compliance:

```bash
npm test
```

- `tests/scoring.test.js` — `TailScore™` pillars, hard trap caps, `"Why Did It Move?"` regimes, fresh launch detection, null/`NaN` safety
- `tests/wallet_and_quote.test.js` — SPL wallet aggregation, empty wallet handling, dust filtering, Jupiter slippage guardrails, base58 validation
- `tests/api_and_mcp.test.js` — Natural-language constraint parser, all 6 MCP tools, JSON-RPC error codes (`-32700`, `-32600`, `-32601`), mandatory CoinGecko attribution & zero-leaked-key compliance check

---

## Security, Environment Variables & Attribution

- **Zero Exposed API Keys:** Works out-of-the-box with CoinGecko public & Onchain endpoints; optional server-side `COINGECKO_API_KEY` (and `COINGECKO_PRO="true"`) are read strictly inside Vercel serverless functions and never shipped to the browser.
- **Attribution:** **Data by CoinGecko API** is prominently displayed across every UI screen, API payload, wallet audit, agent brief, and MCP response.
- *Informational & research tooling only — not financial advice.*
