# TailRadar v2 — Autonomous Solana Long-Tail Agent, Wallet Risk Scanner & Live MCP Server

> **Built for "Long Tail: A CoinGecko API Hackathon on Solana" (Superteam Earn · AI Agents Track)**
> **Live App:** https://nglabs-tailradar.vercel.app · **Live MCP Endpoint:** `POST https://nglabs-tailradar.vercel.app/api/mcp`
> **Data by CoinGecko API**

TailRadar v2 is a grounded autonomous research agent, real-time **Solana SPL wallet risk auditor**, **live Jupiter Quote swap simulator**, and **6-tool HTTP JSON-RPC 2.0 MCP Server** powered by **CoinGecko Onchain DEX API**, **CoinGecko Markets API**, **Jupiter Quote API**, and **Solana Mainnet RPC**.

---

## What Makes TailRadar v2 Different

1. **Grounded "Why Did It Move?" Engine (Zero Hallucinations):** Every live trending & newly launched Solana DEX pool is analyzed across 1h-vs-24h volume acceleration (`vol_accel_1h`), hourly vs daily buy-pressure shift (`flow_shift_pp`), liquidity safety floor (`<$25k` hard trap cap), and FDV/Liquidity overhang—producing a deterministic causal explanation traceable 100% to live CoinGecko Onchain telemetry.
2. **Live Solana Mainnet SPL Wallet Risk Scanner (`GET /api/wallet`):** Paste any Solana wallet address → TailRadar queries Solana Mainnet RPC (`getBalance` + `getTokenAccountsByOwner`), enriches SPL mints in one batch via **CoinGecko Onchain Multi-Token API**, calculates live portfolio trap exposure, and surfaces 1-click Jupiter exit routes.
3. **Live Jupiter Swap Impact Guardrail (`GET /api/quote`):** Before any human or AI agent trades a long-tail pool, TailRadar calls **Jupiter's live Quote API** (`1 SOL → Token`) to verify exact output tokens, DEX route hops (Raydium/Orca/Meteora/PumpSwap), and price-impact safety (`CLEAN_ROUTE / MODERATE_SLIPPAGE / HIGH_SLIPPAGE_ABORT`).
4. **6-Tool HTTP MCP Server (`POST /api/mcp`):** Standard JSON-RPC 2.0 Model Context Protocol server usable directly from Claude Desktop, Cursor, Antigravity, or custom Solana trading agents.

---

## Live Architecture

```
CoinGecko Onchain DEX & Multi-Token API ──┐
CoinGecko Solana Ecosystem Markets      ──┼──▶ TailRadar Quant & Agent Engine (lib/coingecko.js)
Solana Mainnet RPC (Slot, TPS, SPL)     ──┤    ├── GET  /api/radar   (Long-Tail Pool Screener)
Jupiter v1 Live Quote API               ──┘    ├── POST /api/agent   (4-Step Research + "Why Did It Move?")
                                               ├── GET  /api/wallet  (Live Solana SPL Wallet Risk Audit)
                                               ├── GET  /api/quote   (Live Jupiter Swap Route & Slippage)
                                               └── POST /api/mcp     (JSON-RPC 2.0 MCP Server — 6 Tools)
```

---

## Connect Any AI Agent via MCP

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

### Live `curl` Verification

```bash
# Audit any Solana wallet's long-tail liquidity trap exposure
curl -X POST https://nglabs-tailradar.vercel.app/api/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"audit_solana_wallet","arguments":{"wallet_address":"5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9"}}}'

# Fetch a live 1 SOL -> JUP Jupiter swap route & slippage guardrail
curl "https://nglabs-tailradar.vercel.app/api/quote?mint=JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN&sol=1"
```

---

## Attribution & Security
- **Data by CoinGecko API** displayed across every live data panel, agent memo, wallet audit, and API payload.
- Zero exposed API keys in client code or repository (`COINGECKO_API_KEY` read strictly server-side if configured).
- Informational research tool only — not financial advice.
