import { ATTRIBUTION, getSolanaEcosystemMarkets, getSolanaPools, getSolanaPulse } from "../lib/coingecko.js";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "public, s-maxage=45, stale-while-revalidate=120");
  if (req.method === "OPTIONS") return res.status(204).end();

  const mode = String(req.query?.mode || "trending").toLowerCase();
  const rawMinLiq = Number(req.query?.min_liq ?? 0);
  const minLiq = Number.isFinite(rawMinLiq) && rawMinLiq > 0 ? rawMinLiq : 0;
  const sort = String(req.query?.sort || "tail_score");

  try {
    const [trendingRes, newRes, ecoRes, pulse] = await Promise.allSettled([
      getSolanaPools("trending"),
      mode === "new" || mode === "all" ? getSolanaPools("new") : Promise.resolve([]),
      getSolanaEcosystemMarkets(24),
      getSolanaPulse()
    ]);

    const trending = trendingRes.status === "fulfilled" ? trendingRes.value : [];
    const fresh = newRes.status === "fulfilled" ? newRes.value : [];
    const ecosystem = ecoRes.status === "fulfilled" ? ecoRes.value : [];
    const solana = pulse.status === "fulfilled" ? pulse.value : { slot: null, tps: null, status: "degraded" };

    let pools = mode === "new" ? fresh : (mode === "all" ? [...trending, ...fresh] : trending);
    if (minLiq > 0) {
      pools = pools.filter((p) => p.liquidity_usd >= minLiq);
    }

    const sorters = {
      tail_score: (a, b) => b.tail_score - a.tail_score,
      volume: (a, b) => b.volume_24h - a.volume_24h,
      liquidity: (a, b) => b.liquidity_usd - a.liquidity_usd,
      buy_ratio: (a, b) => b.buy_ratio_24h - a.buy_ratio_24h,
      change: (a, b) => b.change_24h - a.change_24h
    };
    pools.sort(sorters[sort] || sorters.tail_score);

    const passing = pools.filter((p) => p.verdict === "PASS").length;
    const traps = pools.filter((p) => p.verdict === "HIGH_RISK").length;

    return res.status(200).json({
      ok: true,
      attribution: ATTRIBUTION,
      updated_at: new Date().toISOString(),
      solana_network: solana,
      summary: {
        pools_scanned: pools.length,
        guardrail_pass: passing,
        high_risk_traps: traps,
        ecosystem_tokens: ecosystem.length
      },
      pools,
      ecosystem
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message, attribution: ATTRIBUTION });
  }
}
