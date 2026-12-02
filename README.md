# TailRadar — Autonomous Solana Long-Tail Intelligence Agent & Live MCP Server

> **Built for "Long Tail: A CoinGecko API Hackathon on Solana" (Superteam Earn · AI Agents Track)**
> **Data by CoinGecko API**

TailRadar is a live autonomous research agent, quantitative long-tail DEX pool screener, and **Model Context Protocol (MCP) JSON-RPC 2.0 server** built on Solana using live CoinGecko Onchain DEX Pool data + CoinGecko Solana Ecosystem Markets + Solana Mainnet RPC telemetry.

---

## Why TailRadar?

Most crypto dashboards only display top-20 tokens, while AI trading agents trying to explore Solana's **long tail** (thousands of newly launched & trending DEX pools) routinely fall into thin-liquidity traps, wash-volume spikes, or extreme FDV overhangs.

**TailRadar solves this for both human analysts and autonomous AI agents:**
1. **Live Long-Tail Ingestion (Data by CoinGecko API):** Pulls real-time Solana trending pools, freshly launched DEX pools, and Solana ecosystem market depth with smart edge caching and zero exposed API keys.
2. **Explainable 100-Point `TailScore™` & Hard Risk Guardrails:**
   - **Liquidity Depth (0–30 pts):** Automatically flags and caps pools with `< $25,000` reserve liquidity (`THIN_LIQUIDITY_TRAP`).
   - **Organic Velocity (`24h Volume / Liquidity`, 0–25 pts):** Rewards active turnover (`1x–25x`) while flagging extreme wash/mania spikes (`>60x`).
   - **Order-Flow Imbalance (`24h` & `1h` Buy Ratio, 0–25 pts):** Separates organic accumulation from distribution dumps.
   - **Valuation Discipline (`FDV / Liquidity`, 0–20 pts):** Penalizes bloated FDV tokens with shallow DEX reserves (`HIGH_FDV_OVERHANG`).
3. **4-Step Autonomous Research Agent (`POST /api/agent`):** Natural-language query parsing + live Solana Mainnet RPC slot/TPS verification + risk guardrail enforcement + copy-ready Markdown briefs and direct **Jupiter**, **Solscan**, and **CoinGecko Pool** routing links.
4. **Live HTTP MCP Server (`POST /api/mcp`):** Standard JSON-RPC 2.0 Model Context Protocol endpoint exposing 4 callable Solana tools so Claude, Cursor, Antigravity, or custom Solana trading agents can query long-tail alpha directly.

---

## Architecture

```
CoinGecko Onchain DEX API (Solana Trending & New Pools)
CoinGecko Markets API (Solana Ecosystem)    ──▶  TailRadar Scoring Engine (lib/coingecko.js)
Solana Mainnet RPC (Live Slot & TPS)             ├── GET  /api/radar  (Screener & KPIs)
                                                 ├── POST /api/agent  (4-Step Autonomous Agent)
                                                 └── POST /api/mcp    (JSON-RPC 2.0 MCP Server)
                                                        ├── scan_solana_longtail
                                                        ├── detect_liquidity_traps
                                                        ├── evaluate_pool_risk
                                                        └── get_solana_network_pulse
```

---

## Quick MCP Integration (Claude / Cursor / Agents)

Add TailRadar directly to your MCP client configuration:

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

### Live `curl` Test

```bash
curl -X POST https://nglabs-tailradar.vercel.app/api/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"scan_solana_longtail","arguments":{"mode":"trending","min_liquidity_usd":50000,"limit":5}}}'
```

---

## Environment Variables (Optional)

TailRadar works out-of-the-box with CoinGecko's public & Onchain endpoints and **never exposes API keys in client code**. To upgrade to CoinGecko Analyst/Pro rate limits in Vercel:

- `COINGECKO_API_KEY` — optional CoinGecko Demo or Pro API key (server-side only)
- `COINGECKO_PRO` — set `"true"` when using a paid Pro/Analyst key

---

## Attribution

**Data by CoinGecko API.** Live network telemetry via Solana Mainnet RPC. Built for informational and research purposes only — not financial advice.
