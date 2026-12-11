const GT_PUBLIC_BASE = "https://api.geckoterminal.com/api/v2/networks/solana";
const CG_ONCHAIN_PRO_BASE = "https://pro-api.coingecko.com/api/v3/onchain/networks/solana";
const CG_PUBLIC = "https://api.coingecko.com/api/v3";
const CG_PRO = "https://pro-api.coingecko.com/api/v3";
const DEFAULT_SOLANA_RPC = "https://api.mainnet-beta.solana.com";
const JUPITER_QUOTE = "https://lite-api.jup.ag/swap/v1/quote";

export const SOL_MINT = "So11111111111111111111111111111111111111112";
export const SPL_TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
export const ATTRIBUTION = "Data by CoinGecko API";

// Well-known regulated stablecoin / wrapped-asset issuers whose mint/freeze authorities
// are expected by design and should NOT be misclassified as memecoin rug risks.
const REGULATED_ISSUER_MINTS = new Set([
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", // PYUSD (Token-2022)
  "USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA"   // USDS
]);

// High-liquidity Solana ecosystem mints prioritized during wallet scans so spam dust
// with 10B+ token units never crowds out real portfolio holdings.
const PRIORITY_SOLANA_MINTS = new Set([
  ...REGULATED_ISSUER_MINTS,
  "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", // JUP
  "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", // BONK
  "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL",  // JTO
  "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3", // PYTH
  "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", // WIF
  "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R", // RAY
  "orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE",  // ORCA
  "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So",  // mSOL
  "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn", // jitoSOL
  "bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1",  // bSOL
  "rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof",  // RENDER
  "hntyVP6YFm1Hg25TN9WGLqM12b8TQmcknKrdu1oxWux",  // HNT
  "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr", // POPCAT
  "MEW1gQWJ3nEXg2qgERiKu7FAFj79PHvQVREQUzScPP5",  // MEW
  "KMNo3nJsBXfcpJTVhZcXLW7RmTwTt4GVFE7suUBo9sS",  // KMNO
  "DriFtupJYLTosbwoN8koMbEYSx54aFAVLddWsbksjwg7", // DRIFT
  "2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv", // PENGU
  "6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN", // TRUMP
  "9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump", // FARTCOIN
  "3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh", // WBTC (Wormhole)
  "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs"  // WETH (Wormhole)
]);

const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const MEM_CACHE = new Map();

function getCached(key, ttlMs = 30000) {
  const hit = MEM_CACHE.get(key);
  if (hit && Date.now() - hit.ts < ttlMs) return hit.val;
  return null;
}

function setCached(key, val) {
  MEM_CACHE.set(key, { ts: Date.now(), val });
  if (MEM_CACHE.size > 80) {
    const oldest = MEM_CACHE.keys().next().value;
    if (oldest) MEM_CACHE.delete(oldest);
  }
  return val;
}

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function getSolanaRpcUrl() {
  return process.env.SOLANA_RPC_URL || DEFAULT_SOLANA_RPC;
}

export function getOnchainConfig() {
  const apiKey = process.env.COINGECKO_API_KEY || "";
  const isPro = Boolean(process.env.COINGECKO_PRO === "true" && apiKey);
  if (isPro) {
    return {
      baseUrl: CG_ONCHAIN_PRO_BASE,
      headers: { "x-cg-pro-api-key": apiKey },
      tier: "coingecko_pro_v3_onchain"
    };
  }
  return {
    baseUrl: GT_PUBLIC_BASE,
    headers: {},
    tier: "coingecko_public_onchain"
  };
}

async function fetchJson(url, opts = {}) {
  const maxRetries = opts.retries ?? (opts.method === "POST" ? 0 : 2);
  let lastErr;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs || 10000);
    try {
      const res = await fetch(url, {
        method: opts.method || "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": "TailRadar-Solana-Agent/2.5",
          ...(opts.headers || {})
        },
        body: opts.body,
        signal: controller.signal
      });
      if (res.status === 429 && attempt < maxRetries) {
        clearTimeout(timer);
        await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
        continue;
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
      }
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries && /429|abort/i.test(String(err?.message || ""))) {
        await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

async function solanaRpc(method, params, timeoutMs = 9000) {
  return fetchJson(getSolanaRpcUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    timeoutMs
  });
}

export async function getSolanaPulse() {
  try {
    const data = await solanaRpc("getRecentPerformanceSamples", [1], 6000);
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

export function evaluateMintAccountSecurity(mint, accountValue, largestHolders = null) {
  if (!accountValue || !accountValue.data?.parsed?.info) {
    return {
      mint,
      status: "unverified",
      token_program: "UNKNOWN",
      mint_authority_active: null,
      freeze_authority_active: null,
      permanent_delegate_active: false,
      transfer_fee_bps: 0,
      extensions: [],
      supply_ui: null,
      top10_holder_pct: null,
      largest_holder_pct: null,
      security_score: 50,
      security_verdict: "UNVERIFIED",
      security_flags: ["MINT_ACCOUNT_UNAVAILABLE"]
    };
  }

  const owner = accountValue.owner || SPL_TOKEN_PROGRAM;
  const tokenProgram = owner === TOKEN_2022_PROGRAM ? "Token-2022" : "SPL";
  const info = accountValue.data.parsed.info;
  const decimals = num(info.decimals, 6);
  const rawSupply = num(info.supply, 0);
  const supplyUi = rawSupply > 0 ? +(rawSupply / Math.pow(10, decimals)).toFixed(4) : 0;

  const mintAuthorityActive = Boolean(info.mintAuthority);
  const freezeAuthorityActive = Boolean(info.freezeAuthority);
  const isRegulated = REGULATED_ISSUER_MINTS.has(mint);

  const rawExtensions = Array.isArray(info.extensions) ? info.extensions : [];
  const extensions = rawExtensions.map((e) => e?.extension).filter(Boolean);
  const permanentDelegateActive = extensions.includes("permanentDelegate");
  const feeExt = rawExtensions.find((e) => e?.extension === "transferFeeConfig");
  const transferFeeBps = num(
    feeExt?.state?.newerTransferFee?.transferFeeBasisPoints ??
    feeExt?.state?.olderTransferFee?.transferFeeBasisPoints,
    0
  );

  let top10Pct = null;
  let largestPct = null;
  if (Array.isArray(largestHolders) && largestHolders.length > 0 && rawSupply > 0) {
    const amounts = largestHolders.map((h) => num(h?.amount, 0)).filter((a) => a > 0);
    if (amounts.length > 0) {
      const top10Sum = amounts.slice(0, 10).reduce((s, x) => s + x, 0);
      top10Pct = +Math.min(100, (top10Sum / rawSupply) * 100).toFixed(1);
      largestPct = +Math.min(100, (amounts[0] / rawSupply) * 100).toFixed(1);
    }
  }

  const flags = [];
  let score = 100;

  if (isRegulated) {
    flags.push("REGULATED_ISSUER_AUTHORITY");
  } else {
    if (freezeAuthorityActive) {
      flags.push("FREEZE_AUTHORITY_ACTIVE");
      score -= 45;
    }
    if (mintAuthorityActive) {
      flags.push("MINT_AUTHORITY_ACTIVE");
      score -= 30;
    }
    if (permanentDelegateActive) {
      flags.push("PERMANENT_DELEGATE_ACTIVE");
      score -= 45;
    }
    if (transferFeeBps >= 500) {
      flags.push("HIGH_TRANSFER_FEE_TAX");
      score -= 25;
    } else if (transferFeeBps > 0) {
      flags.push("TRANSFER_FEE_ENABLED");
      score -= 8;
    }
  }

  if (largestPct !== null && largestPct >= 35) {
    flags.push("SINGLE_WHALE_DOMINANCE");
    score -= 22;
  } else if (top10Pct !== null && top10Pct >= 70) {
    flags.push("CONCENTRATED_TOP10_SUPPLY");
    score -= 15;
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  let verdict = "VERIFIED_CLEAN";
  if (isRegulated) {
    verdict = "REGULATED_ISSUER";
  } else if (freezeAuthorityActive || permanentDelegateActive || score < 50) {
    verdict = "RUG_RISK";
  } else if (mintAuthorityActive || score < 80) {
    verdict = "CAUTION";
  }

  return {
    mint,
    status: "live",
    token_program: tokenProgram,
    is_regulated_issuer: isRegulated,
    mint_authority_active: mintAuthorityActive,
    freeze_authority_active: freezeAuthorityActive,
    permanent_delegate_active: permanentDelegateActive,
    transfer_fee_bps: transferFeeBps,
    extensions,
    supply_ui: supplyUi,
    top10_holder_pct: top10Pct,
    largest_holder_pct: largestPct,
    security_score: score,
    security_verdict: verdict,
    security_flags: flags
  };
}

export async function inspectTokensSecurityBatch(mints = []) {
  const unique = [...new Set(mints.map((m) => String(m || "").trim()).filter((m) => BASE58_RE.test(m)))].slice(0, 20);
  const map = {};
  if (unique.length === 0) return map;
  try {
    const rpc = await solanaRpc("getMultipleAccounts", [unique, { encoding: "jsonParsed" }], 8000);
    const values = rpc?.result?.value || [];
    unique.forEach((mint, idx) => {
      map[mint] = evaluateMintAccountSecurity(mint, values[idx] || null, null);
    });
  } catch {
    unique.forEach((mint) => {
      map[mint] = evaluateMintAccountSecurity(mint, null, null);
    });
  }
  return map;
}

export async function inspectTokenSecurity(mintAddress) {
  const clean = String(mintAddress || "").trim();
  if (!BASE58_RE.test(clean)) {
    throw new Error("Provide a valid Solana SPL token mint address (32–44 base58 characters).");
  }
  const accRpc = await solanaRpc("getAccountInfo", [clean, { encoding: "jsonParsed" }], 8000);
  const accountValue = accRpc?.result?.value || null;
  if (!accountValue) {
    throw new Error("Solana token mint account not found on Mainnet RPC.");
  }
  // Best-effort holder concentration check (gracefully skipped if public RPC throttles 429)
  let largest = null;
  try {
    const holderRpc = await solanaRpc("getTokenLargestAccounts", [clean], 5000);
    if (Array.isArray(holderRpc?.result?.value)) {
      largest = holderRpc.result.value;
    }
  } catch {
    largest = null;
  }
  return {
    attribution: ATTRIBUTION,
    ...evaluateMintAccountSecurity(clean, accountValue, largest)
  };
}

export function analyzeOhlcvCandles(candles = []) {
  if (!Array.isArray(candles) || candles.length === 0) {
    return {
      candles_count: 0,
      high_24h: 0,
      low_24h: 0,
      open_24h: 0,
      current_close: 0,
      range_24h_pct: 0,
      drawdown_from_24h_high_pct: 0,
      realized_hourly_vol_pct: 0,
      recent_6h_volume_share_pct: 0,
      structure_verdict: "INSUFFICIENT_HISTORY",
      flags: ["NO_OHLCV_HISTORY"]
    };
  }

  // CoinGecko Onchain OHLCV returns newest-first: [timestamp, open, high, low, close, volume_usd]
  const sorted = [...candles]
    .filter((c) => Array.isArray(c) && c.length >= 6)
    .sort((a, b) => num(a[0]) - num(b[0]));

  if (sorted.length === 0) {
    return analyzeOhlcvCandles([]);
  }

  let high24 = -Infinity;
  let low24 = Infinity;
  let totalVol = 0;
  const returns = [];

  for (let i = 0; i < sorted.length; i++) {
    const [, open, high, low, close, vol] = sorted[i].map((x) => num(x));
    if (high > high24) high24 = high;
    if (low > 0 && low < low24) low24 = low;
    totalVol += Math.max(0, vol);
    if (i > 0) {
      const prevClose = num(sorted[i - 1][4]);
      if (prevClose > 0 && close > 0) {
        returns.push(((close - prevClose) / prevClose) * 100);
      }
    } else if (open > 0 && close > 0) {
      returns.push(((close - open) / open) * 100);
    }
  }

  const open24 = num(sorted[0][1]);
  const currentClose = num(sorted[sorted.length - 1][4]);
  const safeLow = Number.isFinite(low24) && low24 > 0 ? low24 : currentClose;
  const safeHigh = Number.isFinite(high24) && high24 > 0 ? high24 : currentClose;

  const drawdownPct = safeHigh > 0 ? +Math.max(0, ((safeHigh - currentClose) / safeHigh) * 100).toFixed(2) : 0;
  const rangePct = safeLow > 0 ? +(((safeHigh - safeLow) / safeLow) * 100).toFixed(2) : 0;

  let volStd = 0;
  if (returns.length >= 2) {
    const mean = returns.reduce((s, r) => s + r, 0) / returns.length;
    const variance = returns.reduce((s, r) => s + Math.pow(r - mean, 2), 0) / returns.length;
    volStd = +Math.sqrt(variance).toFixed(2);
  }

  const recent6 = sorted.slice(-6).reduce((s, c) => s + Math.max(0, num(c[5])), 0);
  const recent6Share = totalVol > 0 ? +((recent6 / totalVol) * 100).toFixed(1) : 0;

  const flags = [];
  if (drawdownPct >= 35) flags.push("PUMP_DUMP_WICK");
  if (volStd >= 25) flags.push("EXTREME_HOURLY_VOLATILITY");
  if (recent6Share >= 55 && drawdownPct < 15) flags.push("VOLUME_ACCELERATING");
  if (recent6Share <= 12 && sorted.length >= 12) flags.push("MOMENTUM_FADING");

  let verdict = "CONSOLIDATING";
  if (drawdownPct >= 35) verdict = "PUMP_DUMP_WICK";
  else if (volStd >= 25) verdict = "EXTREME_VOLATILITY";
  else if (drawdownPct <= 10 && open24 > 0 && currentClose > open24 * 1.03) verdict = "HEALTHY_UPTREND";

  return {
    candles_count: sorted.length,
    high_24h: safeHigh,
    low_24h: safeLow,
    open_24h: open24,
    current_close: currentClose,
    range_24h_pct: rangePct,
    drawdown_from_24h_high_pct: drawdownPct,
    realized_hourly_vol_pct: volStd,
    recent_6h_volume_share_pct: recent6Share,
    structure_verdict: verdict,
    flags
  };
}

export async function getPoolOhlcvMetrics(poolAddress) {
  const clean = String(poolAddress || "").trim();
  if (!BASE58_RE.test(clean)) {
    throw new Error("Provide a valid Solana pool address (32–44 base58 characters).");
  }
  const cfg = getOnchainConfig();
  const data = await fetchJson(`${cfg.baseUrl}/pools/${clean}/ohlcv/hour?aggregate=1&limit=24`, {
    headers: cfg.headers,
    timeoutMs: 10000
  });
  const list = data?.data?.attributes?.ohlcv_list || [];
  return {
    attribution: ATTRIBUTION,
    pool_address: clean,
    timeframe: "1h_x_24",
    ...analyzeOhlcvCandles(list)
  };
}

export function applyOnchainVerification(pool, security = null, jupiterQuote = null) {
  const flags = [...(pool.flags || [])];
  let score = pool.tail_score;
  let verdict = pool.verdict;
  let executionStatus = "UNVERIFIED_EXECUTION";

  if (security && security.status === "live") {
    for (const sf of security.security_flags || []) {
      if (!flags.includes(sf)) flags.push(sf);
    }
    if (!security.is_regulated_issuer) {
      if (security.freeze_authority_active || security.permanent_delegate_active) {
        score = Math.min(35, Math.max(0, score - 40));
        verdict = "HIGH_RISK";
        executionStatus = "BLOCKED_ONCHAIN_RUG_RISK";
      } else if (security.mint_authority_active) {
        score = Math.min(55, Math.max(0, score - 22));
        if (verdict === "PASS") verdict = "WATCH";
        if (score < 48) verdict = "HIGH_RISK";
        executionStatus = "CAUTION_MINT_ACTIVE";
      } else if (security.transfer_fee_bps >= 500) {
        score = Math.max(0, score - 20);
        if (verdict === "PASS") verdict = "WATCH";
        executionStatus = "CAUTION_TRANSFER_TAX";
      }
    }
  }

  if (jupiterQuote) {
    if (jupiterQuote.execution_guardrail === "HIGH_SLIPPAGE_ABORT") {
      if (!flags.includes("HIGH_SLIPPAGE_ABORT")) flags.push("HIGH_SLIPPAGE_ABORT");
      score = Math.min(52, Math.max(0, score - 20));
      verdict = "HIGH_RISK";
      if (executionStatus !== "BLOCKED_ONCHAIN_RUG_RISK") {
        executionStatus = "BLOCKED_SLIPPAGE";
      }
    } else if (
      executionStatus === "UNVERIFIED_EXECUTION" &&
      security &&
      (security.security_verdict === "VERIFIED_CLEAN" || security.security_verdict === "REGULATED_ISSUER")
    ) {
      if (jupiterQuote.execution_guardrail === "CLEAN_ROUTE") {
        score = Math.min(100, score + 4);
        executionStatus = verdict === "PASS" ? "APPROVED_EXECUTION" : "WATCH_VERIFIED_ROUTE";
      } else {
        executionStatus = "CAUTION_MODERATE_SLIPPAGE";
      }
    }
  } else if (
    executionStatus === "UNVERIFIED_EXECUTION" &&
    security &&
    (security.security_verdict === "VERIFIED_CLEAN" || security.security_verdict === "REGULATED_ISSUER")
  ) {
    executionStatus = verdict === "PASS" ? "VERIFIED_CONTRACT" : "WATCH_CONTRACT_CLEAN";
  }

  return {
    ...pool,
    tail_score: Math.round(score),
    verdict,
    flags,
    onchain_security: security,
    jupiter_1sol_quote: jupiterQuote,
    execution_status: executionStatus
  };
}

export async function getSolanaPools(mode = "trending") {
  const cleanMode = mode === "new" ? "new" : "trending";
  const cacheKey = `pools:${cleanMode}`;
  const cached = getCached(cacheKey, 30000);
  if (cached) return cached;

  const cfg = getOnchainConfig();
  const endpoint = cleanMode === "new"
    ? `${cfg.baseUrl}/new_pools?page=1`
    : `${cfg.baseUrl}/trending_pools?page=1`;
  const data = await fetchJson(endpoint, { headers: cfg.headers, timeoutMs: 10000 });
  const list = Array.isArray(data?.data) ? data.data : [];
  return setCached(cacheKey, list.map((item) => scorePool(item, cleanMode)));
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
  if (!BASE58_RE.test(clean)) {
    throw new Error("Provide a valid Solana pool address (32–44 base58 characters).");
  }
  const cfg = getOnchainConfig();
  const data = await fetchJson(`${cfg.baseUrl}/pools/${clean}`, { headers: cfg.headers, timeoutMs: 10000 });
  if (!data?.data) throw new Error("Pool not found on CoinGecko Onchain (Solana).");
  return scorePool(data.data, "direct_lookup");
}

export async function getJupiterQuote({ outputMint, solAmount = 1, slippageBps = 100 }) {
  const cleanMint = String(outputMint || "").trim();
  if (!BASE58_RE.test(cleanMint)) {
    throw new Error("Provide a valid Solana output token mint address (32–44 base58 characters).");
  }
  if (cleanMint === SOL_MINT) {
    throw new Error("Output mint cannot be wrapped SOL when quoting SOL input.");
  }
  const cfg = getOnchainConfig();
  const clampedSol = Math.min(1000, Math.max(0.01, num(solAmount, 1)));
  const lamports = Math.max(10_000_000, Math.round(clampedSol * 1e9));
  const url = `${JUPITER_QUOTE}?inputMint=${SOL_MINT}&outputMint=${cleanMint}&amount=${lamports}&slippageBps=${Math.min(500, Math.max(10, num(slippageBps, 100)))}`;
  const [quote, tokenMeta] = await Promise.all([
    fetchJson(url, { timeoutMs: 10000 }),
    fetchJson(`${cfg.baseUrl}/tokens/multi/${SOL_MINT},${cleanMint}`, { headers: cfg.headers, timeoutMs: 8000 }).catch(() => null)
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

export function selectWalletCandidateMints(balancesByMint, maxMints = 89) {
  const selected = [];
  const seen = new Set();
  const add = (mint) => {
    if (mint && mint !== SOL_MINT && !seen.has(mint) && selected.length < maxMints) {
      seen.add(mint);
      selected.push(mint);
    }
  };

  // 1. Always evaluate held priority Solana ecosystem / stablecoin mints first
  for (const mint of balancesByMint.keys()) {
    if (PRIORITY_SOLANA_MINTS.has(mint)) add(mint);
  }

  // 2. Partition remaining tokens so billion-supply spam dust cannot crowd out real DeFi/mid-unit positions
  const rest = Array.from(balancesByMint.entries()).filter(([m]) => !seen.has(m) && m !== SOL_MINT);
  const midUnit = rest.filter(([, amt]) => amt >= 0.01 && amt <= 500_000).sort((a, b) => b[1] - a[1]);
  const highUnit = rest.filter(([, amt]) => amt > 500_000).sort((a, b) => b[1] - a[1]);
  const fractional = rest.filter(([, amt]) => amt < 0.01).sort((a, b) => b[1] - a[1]);

  // Interleave mid-unit (up to 45), high-unit memecoins (up to 30), fractional high-value (up to 14), then remainder
  for (const [m] of midUnit.slice(0, 45)) add(m);
  for (const [m] of highUnit.slice(0, 30)) add(m);
  for (const [m] of fractional.slice(0, 14)) add(m);
  for (const [m] of rest) add(m);

  return selected;
}

export async function auditSolanaWallet(walletAddress) {
  const clean = String(walletAddress || "").trim();
  if (!BASE58_RE.test(clean)) {
    throw new Error("Provide a valid Solana wallet address (32–44 base58 characters).");
  }

  const [balRes, splRes, tok22Res] = await Promise.all([
    solanaRpc("getBalance", [clean], 9000),
    solanaRpc("getTokenAccountsByOwner", [clean, { programId: SPL_TOKEN_PROGRAM }, { encoding: "jsonParsed" }], 12000),
    solanaRpc("getTokenAccountsByOwner", [clean, { programId: TOKEN_2022_PROGRAM }, { encoding: "jsonParsed" }], 12000).catch(() => ({ result: { value: [] } }))
  ]);

  const solBalance = num(balRes?.result?.value) / 1e9;
  const balancesByMint = new Map();
  const programByMint = new Map();
  let splLegacyCount = 0;
  let token2022Count = 0;

  const ingestAccounts = (accounts, programLabel) => {
    const seenInProgram = new Set();
    for (const acc of accounts || []) {
      const info = acc?.account?.data?.parsed?.info;
      const mint = info?.mint;
      const amt = num(info?.tokenAmount?.uiAmount);
      if (mint && amt > 0) {
        balancesByMint.set(mint, (balancesByMint.get(mint) || 0) + amt);
        if (!programByMint.has(mint)) programByMint.set(mint, programLabel);
        seenInProgram.add(mint);
      }
    }
    return seenInProgram.size;
  };

  splLegacyCount = ingestAccounts(splRes?.result?.value, "SPL");
  token2022Count = ingestAccounts(tok22Res?.result?.value, "Token-2022");

  const totalNonZeroSpl = balancesByMint.size;
  const candidateMints = selectWalletCandidateMints(balancesByMint, 89);

  // Batch CoinGecko Onchain multi-token enrichment in chunks of 30 (up to 3 parallel chunks = 90 mints!)
  const cfg = getOnchainConfig();
  const allToQuery = [SOL_MINT, ...candidateMints];
  const chunks = [];
  for (let i = 0; i < allToQuery.length; i += 30) {
    chunks.push(allToQuery.slice(i, i + 30));
  }

  const chunkResults = await Promise.all(
    chunks.map((chunk, idx) =>
      fetchJson(`${cfg.baseUrl}/tokens/multi/${chunk.join(",")}`, { headers: cfg.headers, timeoutMs: 10000 })
        .catch((err) => {
          if (idx === 0) throw err;
          return { data: [] };
        })
    )
  );

  const metaMap = {};
  for (const res of chunkResults) {
    for (const item of res?.data || []) {
      if (item?.attributes?.address) {
        metaMap[item.attributes.address] = item.attributes;
      }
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
      token_program: programByMint.get(mint) || "SPL",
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
    spl_legacy_accounts: splLegacyCount,
    token_2022_accounts: token2022Count,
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
