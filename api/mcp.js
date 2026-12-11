import {
  ATTRIBUTION,
  SOL_MINT,
  applyOnchainVerification,
  auditSolanaWallet,
  getJupiterQuote,
  getPoolOhlcvMetrics,
  getSolanaPools,
  getSolanaPulse,
  inspectPoolByAddress,
  inspectTokenSecurity
} from "../lib/coingecko.js";

const TOOLS = [
  {
    name: "scan_solana_longtail",
    description: "Scan live Solana long-tail DEX pools from CoinGecko Onchain API, ranked by TailScore with grounded 'Why Did It Move?' causal breakdowns.",
    inputSchema: {
      type: "object",
      properties: {
        mode: { type: "string", enum: ["trending", "new"], default: "trending" },
        min_liquidity_usd: { type: "number", default: 50000 },
        min_buy_ratio: { type: "number", default: 50 },
        limit: { type: "number", default: 8 }
      }
    }
  },
  {
    name: "detect_liquidity_traps",
    description: "Identify high-risk Solana pools currently trending with thin liquidity (<$25k), extreme turnover mania (>60x), or severe FDV overhang (>80x liquidity).",
    inputSchema: {
      type: "object",
      properties: {
        mode: { type: "string", enum: ["trending", "new"], default: "trending" },
        limit: { type: "number", default: 6 }
      }
    }
  },
  {
    name: "evaluate_pool_risk",
    description: "Full end-to-end audit of a specific Solana pool address: CoinGecko TailScore, 'Why Did It Move?' diagnosis, 24h OHLCV drawdown/volatility, Solana RPC Mint/Freeze contract check, and live 1 SOL Jupiter swap quote.",
    inputSchema: {
      type: "object",
      properties: {
        pool_address: { type: "string", description: "Solana DEX pool address" }
      },
      required: ["pool_address"]
    }
  },
  {
    name: "inspect_token_security",
    description: "Audit a Solana SPL or Token-2022 mint directly on Solana Mainnet RPC to detect active Mint Authority, Freeze Authority (honeypot), Token-2022 Permanent Delegate / Transfer Fees, and Top-10 Holder concentration.",
    inputSchema: {
      type: "object",
      properties: {
        mint_address: { type: "string", description: "Solana SPL or Token-2022 mint address (base58)" }
      },
      required: ["mint_address"]
    }
  },
  {
    name: "get_pool_ohlcv_metrics",
    description: "Fetch 24h hourly OHLCV candles from CoinGecko Onchain API for a Solana pool and compute peak-to-current drawdown %, realized hourly volatility, recent 6h volume acceleration, and pump-and-dump wick risk.",
    inputSchema: {
      type: "object",
      properties: {
        pool_address: { type: "string", description: "Solana DEX pool address (base58)" }
      },
      required: ["pool_address"]
    }
  },
  {
    name: "audit_solana_wallet",
    description: "Read a Solana wallet's live SPL + Token-2022 holdings from Solana Mainnet RPC, batch-enrich up to 90 tokens via CoinGecko Onchain API sorted by real USD value, and flag thin-liquidity or FDV traps.",
    inputSchema: {
      type: "object",
      properties: {
        wallet_address: { type: "string", description: "Solana public wallet address (base58)" }
      },
      required: ["wallet_address"]
    }
  },
  {
    name: "get_jupiter_swap_quote",
    description: "Fetch a live executable Jupiter swap quote (SOL -> output_mint) with exact route DEX hops, output tokens, and price impact risk guardrail.",
    inputSchema: {
      type: "object",
      properties: {
        output_mint: { type: "string", description: "Solana SPL token mint address" },
        sol_amount: { type: "number", default: 1 }
      },
      required: ["output_mint"]
    }
  },
  {
    name: "get_solana_network_pulse",
    description: "Fetch real-time Solana mainnet slot height and live transactions-per-second (TPS) from Solana RPC.",
    inputSchema: { type: "object", properties: {} }
  }
];

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();

  if (req.method === "GET") {
    return res.status(200).json({
      protocol: "model-context-protocol",
      version: "2024-11-05",
      server: { name: "tailradar-solana-mcp", version: "2.5.0" },
      attribution: ATTRIBUTION,
      endpoint: "POST /api/mcp",
      tools: TOOLS
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ jsonrpc: "2.0", error: { code: -32600, message: "Use POST JSON-RPC 2.0" } });
  }

  let rpc;
  try {
    rpc = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  } catch {
    return res.status(400).json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
  }

  if (!rpc || typeof rpc !== "object" || Array.isArray(rpc) || typeof rpc.method !== "string") {
    return res.status(400).json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid JSON-RPC 2.0 request object." } });
  }

  const hasId = Object.prototype.hasOwnProperty.call(rpc, "id") && rpc.id !== undefined;
  const id = hasId ? rpc.id : 1;
  const method = rpc.method;
  const params = (rpc.params && typeof rpc.params === "object") ? rpc.params : {};

  // MCP lifecycle notifications (e.g. notifications/initialized) must be acknowledged cleanly
  if (method === "notifications/initialized" || method.startsWith("notifications/")) {
    if (!hasId) return res.status(204).end();
    return res.status(200).json({ jsonrpc: "2.0", id, result: {} });
  }

  if (method === "ping") {
    return res.status(200).json({ jsonrpc: "2.0", id, result: {} });
  }

  if (method === "initialize") {
    return res.status(200).json({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "tailradar-solana-mcp", version: "2.5.0" }
      }
    });
  }

  if (method === "tools/list") {
    return res.status(200).json({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  }

  if (method === "tools/call") {
    const toolName = params.name;
    const args = params.arguments || {};
    try {
      let payload;
      if (toolName === "scan_solana_longtail") {
        const pools = await getSolanaPools(args.mode === "new" ? "new" : "trending");
        const minLiq = Number(args.min_liquidity_usd ?? 50000);
        const minBuy = Number(args.min_buy_ratio ?? 50);
        const limit = Math.min(20, Math.max(1, Number(args.limit ?? 8)));
        const filtered = pools
          .filter((p) => p.liquidity_usd >= minLiq && p.buy_ratio_24h >= minBuy)
          .sort((a, b) => b.tail_score - a.tail_score)
          .slice(0, limit);
        payload = { attribution: ATTRIBUTION, count: filtered.length, pools: filtered };
      } else if (toolName === "detect_liquidity_traps") {
        const pools = await getSolanaPools(args.mode === "new" ? "new" : "trending");
        const limit = Math.min(20, Math.max(1, Number(args.limit ?? 6)));
        const traps = pools
          .filter((p) => p.verdict === "HIGH_RISK" || p.flags.includes("THIN_LIQUIDITY_TRAP") || p.flags.includes("HIGH_FDV_OVERHANG"))
          .sort((a, b) => a.tail_score - b.tail_score)
          .slice(0, limit);
        payload = { attribution: ATTRIBUTION, count: traps.length, traps };
      } else if (toolName === "evaluate_pool_risk") {
        const [pool, ohlcv] = await Promise.all([
          inspectPoolByAddress(args.pool_address),
          getPoolOhlcvMetrics(args.pool_address).catch(() => null)
        ]);
        const [security, jupiterQuote] = pool.base_mint && pool.base_mint !== SOL_MINT
          ? await Promise.all([
              inspectTokenSecurity(pool.base_mint).catch(() => null),
              getJupiterQuote({ outputMint: pool.base_mint, solAmount: 1 }).catch(() => null)
            ])
          : [null, null];
        const verifiedPool = applyOnchainVerification(pool, security, jupiterQuote);
        payload = {
          attribution: ATTRIBUTION,
          pool: verifiedPool,
          onchain_security: security,
          ohlcv_24h: ohlcv,
          jupiter_1sol_quote: jupiterQuote
        };
      } else if (toolName === "inspect_token_security") {
        payload = await inspectTokenSecurity(args.mint_address);
      } else if (toolName === "get_pool_ohlcv_metrics") {
        payload = await getPoolOhlcvMetrics(args.pool_address);
      } else if (toolName === "audit_solana_wallet") {
        payload = await auditSolanaWallet(args.wallet_address);
      } else if (toolName === "get_jupiter_swap_quote") {
        payload = await getJupiterQuote({ outputMint: args.output_mint, solAmount: args.sol_amount ?? 1 });
      } else if (toolName === "get_solana_network_pulse") {
        const pulse = await getSolanaPulse();
        payload = { attribution: ATTRIBUTION, solana_network: pulse };
      } else {
        return res.status(200).json({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${toolName}` } });
      }

      return res.status(200).json({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(payload, null, 2) }]
        }
      });
    } catch (err) {
      return res.status(200).json({
        jsonrpc: "2.0",
        id,
        result: { isError: true, content: [{ type: "text", text: err.message }] }
      });
    }
  }

  return res.status(200).json({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
}
