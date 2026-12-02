# Superteam Earn Submission Kit — TailRadar v2 (CoinGecko "Long Tail" Hackathon)

**Target Hackathon:** Long Tail: A CoinGecko API Hackathon on Solana (Superteam Earn)
**Track:** **AI Agents** *(\$25,000 USDC + 1-year CoinGecko API plans across 20 total winners — 5 winners per track)*
**Deadline:** Tuesday, December 15, 2026 (23:59 UTC) · **Winners Announced:** December 22, 2026

---

## Links to Paste on Superteam Earn

- **Project Title:** `TailRadar v2 — Grounded Solana Long-Tail Agent, SPL Wallet Auditor & Live MCP Server`
- **Live Production URL:** `https://nglabs-tailradar.vercel.app`
- **Public GitHub Repo:** `https://github.com/Nicolas6879/tailradar`
- **Live MCP Endpoint:** `https://nglabs-tailradar.vercel.app/api/mcp`

---

## Copy-Paste Submission Description (Tailored to Judges' Exact Rubric)

> **TailRadar v2** is a grounded autonomous Solana long-tail intelligence agent, live **SPL wallet liquidity-trap auditor**, **real-time Jupiter swap impact simulator**, and **6-tool HTTP MCP Server** powered by **CoinGecko Onchain API**, **CoinGecko Markets API**, **Solana Mainnet RPC**, and **Jupiter Quote API** (*Data by CoinGecko API*).
>
> **Why It Matters:** Autonomous AI agents exploring Solana's long tail routinely get caught in thin-liquidity pools (`<$25k` reserves), distribution reversals, or high-slippage routes. TailRadar grounds every decision in real on-chain and CoinGecko market telemetry—zero hallucinated narratives.
>
> **Core Live Capabilities:**
> 1. **Grounded "Why Did It Move?" Engine:** Computes 1h-vs-24h volume acceleration, hourly order-flow shift, liquidity safety, and FDV overhang across trending & newly launched Solana DEX pools, outputting a transparent `TailScore™` (0–100) and regime verdict (`ORGANIC_BREAKOUT`, `THIN_LIQUIDITY_SPIKE`, `DISTRIBUTION_REVERSAL`).
> 2. **Live Solana SPL Wallet Risk Scanner (`/api/wallet`):** Reads real SPL token accounts directly from Solana Mainnet RPC (`getTokenAccountsByOwner`), batch-enriches holdings via **CoinGecko Onchain Multi-Token API**, scores portfolio health, and flags exact dollar exposure to thin-liquidity traps with 1-click Jupiter exit routes.
> 3. **Live Jupiter Quote Execution Guardrail (`/api/quote`):** Simulates a live `1 SOL → Token` swap via Jupiter's live Quote API inside every pool card—showing real DEX hops, output amount, and price-impact safety (`CLEAN_ROUTE` vs `HIGH_SLIPPAGE_ABORT`).
> 4. **6-Tool HTTP JSON-RPC 2.0 MCP Server (`/api/mcp`):** Exposes `scan_solana_longtail`, `detect_liquidity_traps`, `evaluate_pool_risk`, `audit_solana_wallet`, `get_jupiter_swap_quote`, and `get_solana_network_pulse` directly to Claude, Cursor, or autonomous Solana bots.
>
> *Data by CoinGecko API. Zero exposed API keys. Open source.*

---

## 90-Second Demo Video Script (Show Product in First 10 Seconds!)

1. **0:00–0:20 (Live Agent + "Why Did It Move?"):** Open `https://nglabs-tailradar.vercel.app`. Show live Solana Mainnet Slot + TPS + **"Data by CoinGecko API"** badge. Click **"Detect Liquidity Traps"** → show the 4-step live trace and grounded **"Why Did It Move?"** causal card.
2. **0:20–0:40 (Live Jupiter Swap Impact):** Click **"Simulate 1 SOL Quote"** right inside a long-tail pool card → show live Jupiter route hops, exact output tokens, and `price_impact_pct` safety guardrail.
3. **0:40–1:05 (Live Solana SPL Wallet Risk Audit):** Scroll to **Live Solana Wallet Long-Tail Risk Scanner**, show the live Mainnet RPC SPL scan enriched by CoinGecko Onchain Multi-Token API (SOL balance, Wallet Health Score, Trap Exposure `$`, and Jupiter exit links).
4. **1:05–1:30 (6-Tool Live MCP Server):** Scroll to **MCP Server**, click **`audit_solana_wallet`** and **`get_jupiter_swap_quote`** to execute live JSON-RPC 2.0 MCP calls in real time.
