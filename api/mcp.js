import { ATTRIBUTION, getSolanaPools, getSolanaPulse, inspectPoolByAddress } from "../lib/coingecko.js";

const TOOLS = [
  {
    name: "scan_solana_longtail",
    description: "Scan live Solana long-tail DEX pools from CoinGecko Onchain API, ranked by TailScore (liquidity safety, volume velocity, buy/sell imbalance, FDV discipline).",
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
    description: "Inspect a specific Solana pool address on CoinGecko Onchain API and return its TailScore, risk flags, and Jupiter routing link.",
    inputSchema: {
      type: "object",
      properties: {
        pool_address: { type: "string", description: "Solana DEX pool address" }
      },
      required: ["pool_address"]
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
      server: { name: "tailradar-solana-mcp", version: "1.0.0" },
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

  const id = rpc.id ?? 1;
  const method = rpc.method;
  const params = rpc.params || {};

  if (method === "initialize") {
    return res.status(200).json({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "tailradar-solana-mcp", version: "1.0.0" }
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
        const pool = await inspectPoolByAddress(args.pool_address);
        payload = { attribution: ATTRIBUTION, pool };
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
