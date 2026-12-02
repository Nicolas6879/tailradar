const GT_BASE = "https://api.geckoterminal.com/api/v2/networks/solana";
const CG_PUBLIC = "https://api.coingecko.com/api/v3";
const CG_PRO = "https://pro-api.coingecko.com/api/v3";
const SOLANA_RPC = "https://api.mainnet-beta.solana.com";

export const ATTRIBUTION = "Data by CoinGecko API";

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

async function fetchJson(url, opts = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs || 10000);
  try {
    const res = await fetch(url, {
      method: opts.method || "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "TailRadar-Solana-Agent/1.0",
        ...(opts.headers || {})
      },
      body: opts.body,
      signal: controller.signal
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function getSolanaPulse() {
  try {
    const data = await fetchJson(SOLANA_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getRecentPerformanceSamples",
        params: [1]
      }),
      timeoutMs: 6000
    });
    const sample = data?.result?.[0];
    if (sample && sample.samplePeriodSecs > 0) {
      return {
        slot: sample.slot,
        tps: Math.round(sample.numTransactions / sample.samplePeriodSecs),
        non_vote_tps: sample.numNonVoteTransactions
          ? Math.round(sample.numNonVoteTransactions / sample.samplePeriodSecs)
          : null,
        status: "live"
      };
    }
  } catch {
    // Graceful fallback if public RPC throttles
  }
  return { slot: null, tps: null, non_vote_tps: null, status: "degraded" };
}

export function scorePool(raw, sourceTag = "trending") {
  const a = raw.attributes || {};
  const rel = raw.relationships || {};
  const poolAddress = a.address || "";
  const dexId = rel?.dex?.data?.id || "solana-dex";
  const baseTokenId = rel?.base_token?.data?.id || "";
  const baseMint = baseTokenId.startsWith("solana_") ? baseTokenId.slice(7) : baseTokenId;

  const priceUsd = num(a.base_token_price_usd);
  const liquidityUsd = num(a.reserve_in_usd);
  const fdvUsd = num(a.fdv_usd);
  const mcapUsd = num(a.market_cap_usd);
  const vol24 = num(a.volume_usd?.h24);
  const vol1h = num(a.volume_usd?.h1);
  const vol5m = num(a.volume_usd?.m5);
  const chg24 = num(a.price_change_percentage?.h24);
  const chg1h = num(a.price_change_percentage?.h1);
  const chg5m = num(a.price_change_percentage?.m5);

  const tx24 = a.transactions?.h24 || {};
  const buys24 = num(tx24.buys);
  const sells24 = num(tx24.sells);
  const totalTx24 = buys24 + sells24;
  const buyRatio = totalTx24 > 0 ? +(buys24 / totalTx24 * 100).toFixed(1) : 50;

  const tx1h = a.transactions?.h1 || {};
  const buys1h = num(tx1h.buys);
  const sells1h = num(tx1h.sells);
  const totalTx1h = buys1h + sells1h;
  const buyRatio1h = totalTx1h > 0 ? +(buys1h / totalTx1h * 100).toFixed(1) : buyRatio;

  const velocityRatio = liquidityUsd > 0 ? +(vol24 / liquidityUsd).toFixed(2) : 0;
  const fdvToLiq = liquidityUsd > 0 && fdvUsd > 0 ? +(fdvUsd / liquidityUsd).toFixed(1) : 0;

  // Transparent 100-point TailScore model
  // 1) Liquidity Safety (0-30): rewards pools >= $100k, penalizes thin traps < $25k
  let liqScore = 0;
  if (liquidityUsd >= 500000) liqScore = 30;
  else if (liquidityUsd >= 150000) liqScore = 26;
  else if (liquidityUsd >= 50000) liqScore = 20;
  else if (liquidityUsd >= 25000) liqScore = 13;
  else if (liquidityUsd >= 10000) liqScore = 6;
  else liqScore = 2;

  // 2) Organic Velocity (0-25): sweet spot 1x-25x daily turnover; extreme >80x flagged as potential wash/mania
  let velScore = 0;
  if (velocityRatio >= 1 && velocityRatio <= 25) velScore = 25;
  else if (velocityRatio > 25 && velocityRatio <= 60) velScore = 18;
  else if (velocityRatio > 0.3 && velocityRatio < 1) velScore = 14;
  else if (velocityRatio > 60) velScore = 10;
  else velScore = 4;

  // 3) Order-Flow Buy Pressure & 1h Confirmation (0-25)
  let flowScore = 10;
  if (buyRatio >= 58 && buyRatio1h >= 54) flowScore = 25;
  else if (buyRatio >= 53) flowScore = 20;
  else if (buyRatio >= 48) flowScore = 14;
  else flowScore = 6;

  // 4) Valuation Discipline: FDV / Liquidity ratio (0-20)
  let valScore = 12;
  if (fdvToLiq > 0 && fdvToLiq <= 12) valScore = 20;
  else if (fdvToLiq > 12 && fdvToLiq <= 35) valScore = 15;
  else if (fdvToLiq > 35 && fdvToLiq <= 90) valScore = 9;
  else if (fdvToLiq > 90) valScore = 3;

  let tailScore = Math.round(liqScore + velScore + flowScore + valScore);

  const flags = [];
  if (liquidityUsd < 25000) flags.push("THIN_LIQUIDITY_TRAP");
  if (fdvToLiq > 80) flags.push("HIGH_FDV_OVERHANG");
  if (velocityRatio > 60) flags.push("EXTREME_TURNOVER_MANIA");
  if (totalTx24 < 40) flags.push("LOW_PARTICIPATION");
  if (buyRatio < 45) flags.push("SELL_PRESSURE_DOMINANT");
  if (liquidityUsd >= 100000 && buyRatio >= 54 && fdvToLiq <= 40 && totalTx24 >= 100) {
    flags.push("ORGANIC_ACCUMULATION");
  }

  // Hard guardrail caps
  if (liquidityUsd < 25000) tailScore = Math.min(tailScore, 42);
  if (totalTx24 < 20) tailScore = Math.min(tailScore, 38);

  let verdict = "WATCH";
  if (tailScore >= 74 && !flags.includes("THIN_LIQUIDITY_TRAP")) verdict = "PASS";
  else if (tailScore < 48 || flags.includes("THIN_LIQUIDITY_TRAP")) verdict = "HIGH_RISK";

  return {
    id: raw.id,
    name: a.name || "Unknown Pool",
    dex: dexId,
    source: sourceTag,
    pool_address: poolAddress,
    base_mint: baseMint,
    created_at: a.pool_created_at || null,
    price_usd: priceUsd,
    liquidity_usd: Math.round(liquidityUsd),
    fdv_usd: Math.round(fdvUsd),
    market_cap_usd: Math.round(mcapUsd),
    volume_24h: Math.round(vol24),
    volume_1h: Math.round(vol1h),
    volume_5m: Math.round(vol5m),
    change_24h: +chg24.toFixed(2),
    change_1h: +chg1h.toFixed(2),
    change_5m: +chg5m.toFixed(2),
    buys_24h: buys24,
    sells_24h: sells24,
    tx_24h: totalTx24,
    buy_ratio_24h: buyRatio,
    buy_ratio_1h: buyRatio1h,
    velocity_ratio: velocityRatio,
    fdv_to_liq: fdvToLiq,
    tail_score: tailScore,
    verdict,
    flags,
    links: {
      geckoterminal: `https://www.geckoterminal.com/solana/pools/${poolAddress}`,
      jupiter: baseMint ? `https://jup.ag/swap/SOL-${baseMint}` : "https://jup.ag",
      solscan: baseMint ? `https://solscan.io/token/${baseMint}` : `https://solscan.io/account/${poolAddress}`
    }
  };
}

export async function getSolanaPools(mode = "trending") {
  const endpoint = mode === "new"
    ? `${GT_BASE}/new_pools?page=1`
    : `${GT_BASE}/trending_pools?page=1`;
  const data = await fetchJson(endpoint, { timeoutMs: 10000 });
  const list = Array.isArray(data?.data) ? data.data : [];
  return list.map((item) => scorePool(item, mode));
}

export async function getSolanaEcosystemMarkets(perPage = 25) {
  const apiKey = process.env.COINGECKO_API_KEY || "";
  const isPro = Boolean(process.env.COINGECKO_PRO === "true" && apiKey);
  const base = isPro ? CG_PRO : CG_PUBLIC;
  const headers = {};
  if (apiKey) {
    headers[isPro ? "x-cg-pro-api-key" : "x-cg-demo-api-key"] = apiKey;
  }
  const url = `${base}/coins/markets?vs_currency=usd&category=solana-ecosystem&order=volume_desc&per_page=${perPage}&page=1&sparkline=false&price_change_percentage=1h,24h,7d`;
  const list = await fetchJson(url, { headers, timeoutMs: 10000 });
  if (!Array.isArray(list)) return [];
  return list.map((c) => {
    const mcap = num(c.market_cap);
    const fdv = num(c.fully_diluted_valuation);
    const vol = num(c.total_volume);
    const turnover = mcap > 0 ? +(vol / mcap * 100).toFixed(2) : 0;
    const overhang = mcap > 0 && fdv > 0 ? +(fdv / mcap).toFixed(2) : 1;
    return {
      id: c.id,
      symbol: String(c.symbol || "").toUpperCase(),
      name: c.name,
      image: c.image,
      price_usd: num(c.current_price),
      market_cap_usd: Math.round(mcap),
      fdv_usd: Math.round(fdv),
      volume_24h: Math.round(vol),
      change_1h: +num(c.price_change_percentage_1h_in_currency).toFixed(2),
      change_24h: +num(c.price_change_percentage_24h).toFixed(2),
      change_7d: +num(c.price_change_percentage_7d_in_currency).toFixed(2),
      turnover_pct: turnover,
      fdv_mcap_ratio: overhang,
      is_long_tail: mcap > 0 && mcap < 300_000_000,
      coingecko_url: `https://www.coingecko.com/en/coins/${c.id}`
    };
  });
}

export async function inspectPoolByAddress(poolAddress) {
  const clean = String(poolAddress || "").replace(/[^A-Za-z0-9]/g, "");
  if (!clean || clean.length < 20) {
    throw new Error("Provide a valid Solana pool address.");
  }
  const data = await fetchJson(`${GT_BASE}/pools/${clean}`, { timeoutMs: 10000 });
  if (!data?.data) throw new Error("Pool not found on CoinGecko Onchain (Solana).");
  return scorePool(data.data, "direct_lookup");
}
