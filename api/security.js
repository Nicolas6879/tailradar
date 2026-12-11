import { ATTRIBUTION, getPoolOhlcvMetrics, inspectTokenSecurity } from "../lib/coingecko.js";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=60");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") {
    return res.status(405).json({ ok: false, attribution: ATTRIBUTION, error: "Use GET /api/security?mint=<solana_mint>&pool=<optional_pool_address>" });
  }

  const mint = String(req.query?.mint || "").trim();
  const pool = String(req.query?.pool || "").trim();
  if (!mint && !pool) {
    return res.status(400).json({
      ok: false,
      attribution: ATTRIBUTION,
      error: "Provide ?mint=<solana_token_mint> and/or ?pool=<solana_pool_address>."
    });
  }

  try {
    const [tokenSecurity, ohlcv24h] = await Promise.all([
      mint ? inspectTokenSecurity(mint) : Promise.resolve(null),
      pool ? getPoolOhlcvMetrics(pool) : Promise.resolve(null)
    ]);

    return res.status(200).json({
      ok: true,
      attribution: ATTRIBUTION,
      token_security: tokenSecurity,
      ohlcv_24h: ohlcv24h
    });
  } catch (err) {
    const isInput = /valid Solana/i.test(err.message);
    return res.status(isInput ? 400 : 500).json({
      ok: false,
      attribution: ATTRIBUTION,
      error: err.message
    });
  }
}
