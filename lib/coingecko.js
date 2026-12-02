const GT_BASE = "https://api.geckoterminal.com/api/v2/networks/solana";
const CG_PUBLIC = "https://api.coingecko.com/api/v3";
const CG_PRO = "https://pro-api.coingecko.com/api/v3";
const SOLANA_RPC = "https://api.mainnet-beta.solana.com";
const JUPITER_QUOTE = "https://lite-api.jup.ag/swap/v1/quote";
const SOL_MINT = "So11111111111111111111111111111111111111112";
const SPL_TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";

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
        "User-Agent": "TailRadar-Solana-Agent/2.0",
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

export function buildWhyItMoved(pool) {
  const avgHourlyVol = pool.volume_24h > 0 ? pool.volume_24h / 24 : 0;
  const volAccel = avgHourlyVol > 0 ? +(pool.volume_1h / avgHourlyVol).toFixed(2) : 0;
  const flowShift = +(pool.buy_ratio_1h - pool.buy_ratio_24h).toFixed(1);
  const ageHours = pool.created_at
    ? Math.max(0.1, +((Date.now() - new Date(pool.created_at).getTime()) / 3600000).toFixed(1))
    : null;

  const drivers = [];
  if (volAccel >= 2.0) {
    drivers.push(`1h volume ($${pool.volume_1h.toLocaleString()}) accelerated ${volAccel}x above its 24h hourly run-rate`);
  } else if (volAccel > 0 && volAccel <= 0.45) {
    drivers.push(`1h volume ($${pool.volume_1h.toLocaleString()}) cooled to ${volAccel}x of its 24h hourly average`);
  } else {
    drivers.push(`steady $${pool.volume_1h.toLocaleString()} hourly volume (${pool.velocity_ratio}x daily turnover vs liquidity)`);
  }

  if (pool.buy_ratio_1h >= 56 && flowShift >= 0) {
    drivers.push(`buyers control ${pool.buy_ratio_1h}% of 1h trades (up ${flowShift >= 0 ? "+" : ""}${flowShift}pp vs 24h)`);
  } else if (pool.buy_ratio_1h < 47 && pool.change_24h > 10) {
    drivers.push(`distribution warning: 1h buy share slipped to ${pool.buy_ratio_1h}% despite +${pool.change_24h}% 24h gain`);
  } else {
    drivers.push(`balanced order flow (${pool.buy_ratio_24h}% buys across ${pool.tx_24h.toLocaleString()} 24h txns)`);
  }

  if (ageHours !== null && ageHours < 24) {
    drivers.push(`fresh launch (${ageHours}h old on ${pool.dex})`);
  }

  let regime = "STEADY_ROTATION";
  if (pool.liquidity_usd < 25000) regime = "THIN_LIQUIDITY_SPIKE";
  else if (volAccel >= 2.0 && pool.buy_ratio_1h >= 55) regime = "ORGANIC_BREAKOUT";
  else if (pool.change_24h > 15 && pool.buy_ratio_1h < 47) regime = "DISTRIBUTION_REVERSAL";
  else if (pool.change_24h < -15 && pool.buy_ratio_1h >= 56) regime = "DIP_ACCUMULATION";
  else if (pool.velocity_ratio > 60) regime = "HIGH_TURNOVER_MANIA";

  return {
    regime,
    vol_accel_1h: volAccel,
    flow_shift_pp: flowShift,
    pool_age_hours: ageHours,
    summary: `${pool.name} (${pool.change_24h > 0 ? "+" : ""}${pool.change_24h}% 24h / ${pool.change_1h > 0 ? "+" : ""}${pool.change_1h}% 1h): ${drivers.join("; ")}.`
  };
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

  let liqScore = 0;
  if (liquidityUsd >= 500000) liqScore = 30;
  else if (liquidityUsd >= 150000) liqScore = 26;
  else if (liquidityUsd >= 50000) liqScore = 20;
  else if (liquidityUsd >= 25000) liqScore = 13;
  else if (liquidityUsd >= 10000) liqScore = 6;
  else liqScore = 2;

  let velScore = 0;
  if (velocityRatio >= 1 && velocityRatio <= 25) velScore = 25;
  else if (velocityRatio > 25 && velocityRatio <= 60) velScore = 18;
  else if (velocityRatio > 0.3 && velocityRatio < 1) velScore = 14;
  else if (velocityRatio > 60) velScore = 10;
  else velScore = 4;

  let flowScore = 10;
  if (buyRatio >= 58 && buyRatio1h >= 54) flowScore = 25;
  else if (buyRatio >= 53) flowScore = 20;
  else if (buyRatio >= 48) flowScore = 14;
  else flowScore = 6;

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

  if (liquidityUsd < 25000) tailScore = Math.min(tailScore, 42);
  if (totalTx24 < 20) tailScore = Math.min(tailScore, 38);

  let verdict = "WATCH";
  if (tailScore >= 74 && !flags.includes("THIN_LIQUIDITY_TRAP")) verdict = "PASS";
  else if (tailScore < 48 || flags.includes("THIN_LIQUIDITY_TRAP")) verdict = "HIGH_RISK";

  const pool = {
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
  pool.why_it_moved = buildWhyItMoved(pool);
  return pool;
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
  const clean = String(poolAddress || "").trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(clean)) {
    throw new Error("Provide a valid Solana pool address (32–44 base58 characters).");
  }
  const data = await fetchJson(`${GT_BASE}/pools/${clean}`, { timeoutMs: 10000 });
  if (!data?.data) throw new Error("Pool not found on CoinGecko Onchain (Solana).");
  return scorePool(data.data, "direct_lookup");
}

export async function getJupiterQuote({ outputMint, solAmount = 1, slippageBps = 100 }) {
  const cleanMint = String(outputMint || "").trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(cleanMint)) {
    throw new Error("Provide a valid Solana output token mint address (32–44 base58 characters).");
  }
  if (cleanMint === SOL_MINT) {
    throw new Error("Output mint cannot be wrapped SOL when quoting SOL input.");
  }
  const clampedSol = Math.min(1000, Math.max(0.01, num(solAmount, 1)));
  const lamports = Math.max(10_000_000, Math.round(clampedSol * 1e9));
  const url = `${JUPITER_QUOTE}?inputMint=${SOL_MINT}&outputMint=${cleanMint}&amount=${lamports}&slippageBps=${Math.min(500, Math.max(10, num(slippageBps, 100)))}`;
  const [quote, tokenMeta] = await Promise.all([
    fetchJson(url, { timeoutMs: 10000 }),
    fetchJson(`${GT_BASE}/tokens/multi/${SOL_MINT},${cleanMint}`, { timeoutMs: 8000 }).catch(() => null)
  ]);

  const tokenMap = {};
  for (const t of tokenMeta?.data || []) {
    tokenMap[t.attributes?.address] = t.attributes;
  }
  const outMeta = tokenMap[cleanMint] || {};
  const solMeta = tokenMap[SOL_MINT] || {};
  const decimals = num(outMeta.decimals, 6);
  const outUi = num(quote.outAmount) / Math.pow(10, decimals);
  const impactPct = +(num(quote.priceImpactPct) * 100).toFixed(3);
  const routeDexes = (quote.routePlan || []).map((r) => r?.swapInfo?.label).filter(Boolean);

  let executionGuardrail = "CLEAN_ROUTE";
  if (impactPct >= 3) executionGuardrail = "HIGH_SLIPPAGE_ABORT";
  else if (impactPct >= 1) executionGuardrail = "MODERATE_SLIPPAGE";

  return {
    attribution: ATTRIBUTION,
    input_symbol: "SOL",
    input_amount_sol: +(lamports / 1e9).toFixed(4),
    input_usd_est: solMeta.price_usd ? +((lamports / 1e9) * num(solMeta.price_usd)).toFixed(2) : null,
    output_mint: cleanMint,
    output_symbol: outMeta.symbol || "TOKEN",
    output_amount_raw: quote.outAmount,
    output_amount_ui: +outUi.toFixed(4),
    price_impact_pct: impactPct,
    hops: routeDexes.length,
    route_dexes: routeDexes,
    execution_guardrail: executionGuardrail,
    token_liquidity_usd: outMeta.total_reserve_in_usd ? Math.round(num(outMeta.total_reserve_in_usd)) : null,
    jupiter_swap_url: `https://jup.ag/swap/SOL-${cleanMint}`
  };
}

export async function auditSolanaWallet(walletAddress) {
  const clean = String(walletAddress || "").trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(clean)) {
    throw new Error("Provide a valid Solana wallet address (32–44 base58 characters).");
  }

  const [balRes, tokRes] = await Promise.all([
    fetchJson(SOLANA_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getBalance", params: [clean] }),
      timeoutMs: 9000
    }),
    fetchJson(SOLANA_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "getTokenAccountsByOwner",
        params: [clean, { programId: SPL_TOKEN_PROGRAM }, { encoding: "jsonParsed" }]
      }),
      timeoutMs: 12000
    })
  ]);

  const solBalance = num(balRes?.result?.value) / 1e9;
  const rawAccounts = tokRes?.result?.value || [];
  const balancesByMint = new Map();
  for (const acc of rawAccounts) {
    const info = acc?.account?.data?.parsed?.info;
    const mint = info?.mint;
    const amt = num(info?.tokenAmount?.uiAmount);
    if (mint && amt > 0) {
      balancesByMint.set(mint, (balancesByMint.get(mint) || 0) + amt);
    }
  }

  const totalNonZeroSpl = balancesByMint.size;
  // Prioritize up to 28 non-zero SPL mints + SOL for CoinGecko Onchain multi-token enrichment
  const candidateMints = Array.from(balancesByMint.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 28)
    .map(([mint]) => mint);

  const queryMints = [SOL_MINT, ...candidateMints.filter((m) => m !== SOL_MINT)].slice(0, 30);
  const cgData = await fetchJson(`${GT_BASE}/tokens/multi/${queryMints.join(",")}`, { timeoutMs: 10000 });
  const metaMap = {};
  for (const item of cgData?.data || []) {
    if (item?.attributes?.address) {
      metaMap[item.attributes.address] = item.attributes;
    }
  }

  const solPrice = num(metaMap[SOL_MINT]?.price_usd);
  const solUsd = +(solBalance * solPrice).toFixed(2);

  const holdings = [];
  let pricedSplUsd = 0;
  let trapExposureUsd = 0;
  let unpricedDustCount = 0;

  for (const mint of candidateMints) {
    const balance = balancesByMint.get(mint) || 0;
    const meta = metaMap[mint];
    if (!meta || !num(meta.price_usd)) {
      unpricedDustCount += 1;
      continue;
    }
    const price = num(meta.price_usd);
    const usdVal = +(balance * price).toFixed(2);
    const liq = Math.round(num(meta.total_reserve_in_usd));
    const fdv = Math.round(num(meta.fdv_usd));
    const vol24 = Math.round(num(meta.volume_usd?.h24));
    const fdvToLiq = liq > 0 && fdv > 0 ? +(fdv / liq).toFixed(1) : 0;

    const flags = [];
    if (liq < 25000) flags.push("THIN_LIQUIDITY_TRAP");
    if (fdvToLiq > 80) flags.push("HIGH_FDV_OVERHANG");
    if (vol24 < 5000) flags.push("ILLIQUID_EXIT_RISK");

    let risk = "SAFE";
    if (flags.includes("THIN_LIQUIDITY_TRAP") || flags.includes("ILLIQUID_EXIT_RISK")) {
      risk = "HIGH_RISK";
      trapExposureUsd += usdVal;
    } else if (flags.includes("HIGH_FDV_OVERHANG") || liq < 100000) {
      risk = "WATCH";
    }

    pricedSplUsd += usdVal;
    holdings.push({
      symbol: meta.symbol || "SPL",
      name: meta.name || mint.slice(0, 8),
      mint,
      balance: +balance.toFixed(4),
      price_usd: price,
      value_usd: usdVal,
      liquidity_usd: liq,
      fdv_usd: fdv,
      volume_24h: vol24,
      risk,
      flags,
      jupiter_exit_url: `https://jup.ag/swap/${mint}-SOL`,
      solscan_url: `https://solscan.io/token/${mint}`
    });
  }

  holdings.sort((a, b) => b.value_usd - a.value_usd);
  const totalValuedUsd = +(solUsd + pricedSplUsd).toFixed(2);
  const trapSharePct = totalValuedUsd > 0 ? +(trapExposureUsd / totalValuedUsd * 100).toFixed(1) : 0;

  let healthScore = 92;
  if (trapSharePct > 30) healthScore = 38;
  else if (trapSharePct > 10) healthScore = 62;
  else if (holdings.some((h) => h.risk === "HIGH_RISK")) healthScore = 76;

  return {
    ok: true,
    attribution: ATTRIBUTION,
    wallet: clean,
    sol_balance: +solBalance.toFixed(4),
    sol_price_usd: +solPrice.toFixed(2),
    sol_value_usd: solUsd,
    total_spl_accounts: totalNonZeroSpl,
    sampled_spl_evaluated: candidateMints.length,
    priced_longtail_count: holdings.length,
    unpriced_or_illiquid_count: unpricedDustCount,
    total_valued_usd: totalValuedUsd,
    trap_exposure_usd: +trapExposureUsd.toFixed(2),
    trap_exposure_pct: trapSharePct,
    wallet_health_score: healthScore,
    holdings: holdings.slice(0, 15)
  };
}
