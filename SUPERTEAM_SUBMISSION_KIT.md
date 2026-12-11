# Superteam Earn Submission Kit — TailRadar v2.5 (CoinGecko "Long Tail" Hackathon)

**Target Hackathon:** Long Tail: A CoinGecko API Hackathon on Solana (Superteam Earn)
**Track:** **AI Agents** *(\$125,000+ total prize pool: \$31,250+ USDC cash, \$90,000+ CoinGecko API plans & 8 Solana Seeker phones across 25 winners / 5 tracks)*
**Deadline:** Tuesday, December 15, 2026 (23:59 UTC) · **Winners Announced:** December 22, 2026

---

## Links to Paste on Superteam Earn

- **Project Title:** `TailRadar v2.5 — 5-Step Autonomous Solana Long-Tail Agent, On-Chain Rug Shield & 8-Tool MCP Server`
- **Live Production URL:** `https://nglabs-tailradar.vercel.app`
- **Public GitHub Repo:** `https://github.com/Nicolas6879/tailradar`
- **Live MCP Endpoint:** `https://nglabs-tailradar.vercel.app/api/mcp`

---

## Copy-Paste Submission Description (Tailored to Judges' Exact Rubric)

> **TailRadar v2.5** is a **5-step chained autonomous Solana long-tail intelligence agent**, live **On-Chain SPL/Token-2022 Rug Shield**, **24h OHLCV drawdown analyzer**, **dual-program SPL + Token-2022 wallet auditor**, **real-time Jupiter swap impact guardrail**, and **spec-compliant 8-tool HTTP MCP Server** powered by **CoinGecko Onchain API**, **CoinGecko Markets API**, **Solana Mainnet RPC**, and **Jupiter Quote API** (*Data by CoinGecko API*).
>
> **Why It Matters:** Autonomous AI agents exploring Solana's long tail routinely get caught in hidden Mint/Freeze rug contracts, thin-liquidity pools (`<$25k` reserves), pump-and-dump OHLCV wicks, or high-slippage swaps. TailRadar chains real market and on-chain RPC verification in under 100ms—automatically downgrading and blocking dangerous pools before any agent or trader executes.
>
> **Core Live Capabilities:**
> 1. **5-Step Chained Autonomous Agent (`/api/agent`):** Ingests live CoinGecko Onchain DEX pools, verifies Solana Mainnet Slot/TPS, applies quantitative guardrails (`TailScore™` 0–100 + `"Why Did It Move?"` causal breakdown), and **autonomously executes batched Solana RPC Mint/Freeze/Token-2022 contract checks + live `1 SOL` Jupiter swap quotes** on top picks—auto-blocking hidden rugs (`BLOCKED_ONCHAIN_RUG_RISK`) and `>=3%` slippage (`BLOCKED_SLIPPAGE`).
> 2. **Live On-Chain Rug Shield & 24h OHLCV Drawdown Analyzer (`/api/security`):** Verifies SPL & Token-2022 Mint Authority, Freeze Authority, Permanent Delegate, and Transfer Fees directly via Solana Mainnet RPC (properly exempting regulated issuers like USDC/USDT), paired with 24h CoinGecko hourly OHLCV peak drawdown, realized volatility, and `PUMP_DUMP_WICK` detection.
> 3. **Dual-Program SPL + Token-2022 Wallet Risk Scanner (`/api/wallet`):** Scans both legacy `SPL` and modern `Token-2022` accounts on Solana Mainnet RPC, batch-enriches up to 90 mints in parallel via **CoinGecko Onchain Multi-Token API**, ranks strictly by **real USD value** (immune to 10B-unit spam dust), and surfaces exact thin-liquidity trap exposure with 1-click Jupiter exit routes.
> 4. **Spec-Compliant 8-Tool HTTP JSON-RPC 2.0 MCP Server (`/api/mcp`):** Supports `initialize`, `notifications/initialized`, `ping`, `tools/list`, and `tools/call` across 8 live tools (`scan_solana_longtail`, `detect_liquidity_traps`, `evaluate_pool_risk`, `inspect_token_security`, `get_pool_ohlcv_metrics`, `audit_solana_wallet`, `get_jupiter_swap_quote`, `get_solana_network_pulse`).
>
> *Data by CoinGecko API · 26/26 automated CI tests passing · Zero exposed API keys · Open source.*

---

## 90-Second Demo Video Script (Show Live Product Immediately!)

> Tip: Open your local `demo-studio/tailradar-pitch-demo.html` in Chrome, press **`F`** for fullscreen and **`→`** arrow key while reading the built-in English teleprompter (press **`T`** to hide teleprompter if recording single screen).

1. **0:00–0:20 (Hook + 5-Step Autonomous Agent & On-Chain Rug Shield):** Open `https://nglabs-tailradar.vercel.app` (or Slide 4 of Demo Studio). Point out live Solana Mainnet Slot + TPS + **"Data by CoinGecko API"** badge, the **5-step trace (<100ms)**, and every pick card's live **`Token-2022 | MINT REVOKED ✓ | FREEZE REVOKED ✓`** Rug Shield + **auto-verified 1 SOL Jupiter Quote**.
2. **0:20–0:40 (24h CoinGecko OHLCV Drawdown & Slippage Guardrail):** Click **"24h OHLCV Audit"** on the top pick card to show live 24h peak-to-current drawdown %, realized hourly volatility, and 6h volume share—proving the agent catches pump-and-dump wicks and hidden contract rugs before execution.
3. **0:40–1:05 (Dual-Program SPL + Token-2022 Wallet Audit):** Scroll to **Live Solana Wallet Risk Scanner**, showing `3,811 SPL + 434 Token-2022` accounts scanned live from Mainnet RPC, USD-ranked `$2.11M` portfolio (`USDC`, `PLUSEX` flagged as `THIN_LIQUIDITY_TRAP`, `POPCAT`, `USDT`) immune to spam dust.
4. **1:05–1:30 (8-Tool Live MCP Server & Close):** Scroll to **MCP Server (8 Tools)**, click **`inspect_token_security`** and **`tools/list (8)`** live over JSON-RPC 2.0, mention **26/26 passing CI tests** & **Data by CoinGecko API**.
