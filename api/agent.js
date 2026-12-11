import {
  ATTRIBUTION,
  SOL_MINT,
  applyOnchainVerification,
  getJupiterQuote,
  getPoolOhlcvMetrics,
  getSolanaPools,
  getSolanaPulse,
  inspectPoolByAddress,
  inspectTokenSecurity,
  inspectTokensSecurityBatch
} from "../lib/coingecko.js";

function parseDollarValue(rawNum, unit = "") {
  let val = parseFloat(String(rawNum).replace(/,/g, ""));
  if (!Number.isFinite(val)) return null;
  const u = String(unit || "").toLowerCase();
  if (u === "k") val *= 1_000;
  else if (u === "m") val *= 1_000_000;
  return Math.round(val);
}

export function parseConstraints(prompt = "", overrides = {}) {
  const low = prompt.toLowerCase();
  let minLiq = overrides.min_liquidity_usd ?? 50000;
  let minBuy = overrides.min_buy_ratio ?? 52;
  let maxFdvLiq = overrides.max_fdv_to_liq ?? 60;
  const mode = /\b(new|fresh|launch|launches)\b/.test(low) ? "new" : "trending";
  let intent = "alpha_scan";

  // Distinguish protective safety phrases ("low risk", "avoid traps", "no rugs", "safe")
  // from explicit trap-hunting queries ("detect liquidity traps", "flag high-risk pools", "find rugs").
  const isSafetySeeking = /\b(low[- ]?risk|safe|avoid\s+(?:traps?|rugs?)|no\s+(?:traps?|rugs?)|without\s+(?:traps?|rugs?))\b/.test(low);
  const isTrapHunting =
    /\b(detect|flag|find|show|list|hunt|isolate|expose)\b[^.?!]{0,40}\b(traps?|rugs?|high[- ]?risk|overhang|danger|scams?)\b/.test(low) ||
    (!isSafetySeeking && /\b(liquidity\s+traps?|trap\s+audit|rug\s+risks?|high[- ]?risk\s+pools?)\b/.test(low));

  if (isTrapHunting) {
    intent = "trap_audit";
    minLiq = 0;
  } else if (/\b(brief|digest|summary|report)\b/.test(low)) {
    intent = "daily_brief";
  }

  // Parse liquidity in either order: "above $100k liquidity" OR "min liquidity $50,000" OR "liquidity >= 50k"
  const mLiqBefore = low.match(/(?:>|>=|above|over|min(?:imum)?|at\s+least)\s*\$?\s*([\d,]+(?:\.\d+)?)\s*(k|m)?\s*(?:usd\s*)?(?:liq|liquidity)/i)
    || low.match(/\$\s*([\d,]+(?:\.\d+)?)\s*(k|m)?\s*(?:liq|liquidity)/i);
  const mLiqAfter = low.match(/(?:min(?:imum)?\s+)?(?:liq|liquidity)\s*(?:of|>=|>|above|over|:)?\s*\$?\s*([\d,]+(?:\.\d+)?)\s*(k|m)?\b/i);

  const liqMatch = mLiqBefore || mLiqAfter;
  if (liqMatch) {
    const parsed = parseDollarValue(liqMatch[1], liqMatch[2]);
    if (parsed !== null) minLiq = parsed;
  }

  // Parse buy ratio in either order: ">55% buy" OR "buy ratio >= 55%"
  const mBuyBefore = low.match(/(?:>|>=|above|over|min(?:imum)?)\s*(\d{2})\s*%\s*(?:buy|buyers)/i);
  const mBuyAfter = low.match(/(?:buy\s*(?:ratio|flow|pressure))\s*(?:>|>=|above|over|of|:)?\s*(\d{2})\s*%/i);
  const buyMatch = mBuyBefore || mBuyAfter;
  if (buyMatch) minBuy = parseInt(buyMatch[1], 10);

  // Parse max FDV / Liquidity ratio: "max fdv 40x" OR "fdv/liq <= 40"
  const mFdv = low.match(/(?:max(?:imum)?\s+fdv(?:\/liq)?|fdv\s*\/\s*liq\s*(?:<=|<|under|below))\s*(\d+(?:\.\d+)?)\s*x?/i);
  if (mFdv) maxFdvLiq = Math.round(parseFloat(mFdv[1]));

  const addrMatch = prompt.match(/\b([1-9A-HJ-NP-Za-km-z]{32,44})\b/);
  return { minLiq, minBuy, maxFdvLiq, mode, intent, address: addrMatch ? addrMatch[1] : null };
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Use POST with { prompt, guardrails }" });

  let body = {};
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  } catch {
    return res.status(400).json({ ok: false, error: "Invalid JSON request body.", attribution: ATTRIBUTION });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ ok: false, error: "Request body must be a JSON object.", attribution: ATTRIBUTION });
  }
  const prompt = String(body.prompt || "Find organic Solana long-tail pools above $100k liquidity with >53% buy pressure").trim();
  const guardrails = body.guardrails || {};
  const cfg = parseConstraints(prompt, guardrails);

  const trace = [];
  const t0 = Date.now();

  try {
    if (cfg.address) {
      trace.push({ step: 1, action: "resolve_solana_pool", detail: `Querying CoinGecko Onchain API + 24h OHLCV for Solana pool ${cfg.address}` });
      const [pool, pulse, ohlcv] = await Promise.all([
        inspectPoolByAddress(cfg.address),
        getSolanaPulse(),
        getPoolOhlcvMetrics(cfg.address).catch(() => null)
      ]);

      trace.push({ step: 2, action: "verify_onchain_security_and_jupiter", detail: `Auditing SPL/Token-2022 Mint & Freeze Authorities on Solana RPC + live 1 SOL Jupiter swap quote` });
      const [security, jupiterQuote] = pool.base_mint && pool.base_mint !== SOL_MINT
        ? await Promise.all([
            inspectTokenSecurity(pool.base_mint).catch(() => null),
            getJupiterQuote({ outputMint: pool.base_mint, solAmount: 1 }).catch(() => null)
          ])
        : [null, null];

      const verifiedPool = {
        ...applyOnchainVerification(pool, security, jupiterQuote),
        ohlcv_24h: ohlcv
      };

      trace.push({
        step: 3,
        action: "apply_risk_guardrails",
        detail: `Adjusted TailScore ${verifiedPool.tail_score}/100 · Verdict ${verifiedPool.verdict} · Contract ${security?.security_verdict || "N/A"} · OHLCV ${ohlcv?.structure_verdict || "N/A"} (${ohlcv ? ohlcv.drawdown_from_24h_high_pct + "% off 24h high" : "n/a"})`
      });

      return res.status(200).json({
        ok: true,
        attribution: ATTRIBUTION,
        intent: "direct_pool_audit",
        latency_ms: Date.now() - t0,
        solana_network: pulse,
        trace,
        headline: `${verifiedPool.name} scored ${verifiedPool.tail_score}/100 (${verifiedPool.verdict} · ${verifiedPool.execution_status}) after on-chain RPC + Jupiter verification.`,
        picks: [verifiedPool],
        markdown_brief: `## TailRadar Verified Pool Audit — ${verifiedPool.name}\n- **Verdict:** ${verifiedPool.verdict} (TailScore ${verifiedPool.tail_score}/100 · ${verifiedPool.execution_status})\n- **On-Chain Contract:** ${security ? `${security.token_program} · Mint Auth ${security.mint_authority_active ? "ACTIVE" : "REVOKED"} · Freeze Auth ${security.freeze_authority_active ? "ACTIVE" : "REVOKED"}` : "Unavailable"}\n- **24h OHLCV Structure:** ${ohlcv ? `${ohlcv.structure_verdict} (${ohlcv.drawdown_from_24h_high_pct}% off 24h peak · ${ohlcv.realized_hourly_vol_pct}% hourly vol)` : "Unavailable"}\n- **1 SOL Jupiter Quote:** ${jupiterQuote ? `${jupiterQuote.price_impact_pct}% impact (${jupiterQuote.execution_guardrail})` : "Unavailable"}\n- **Liquidity:** $${verifiedPool.liquidity_usd.toLocaleString()} | **24h Vol:** $${verifiedPool.volume_24h.toLocaleString()}\n- **Flags:** ${verifiedPool.flags.join(", ") || "Clean"}\n- *${ATTRIBUTION}*`
      });
    }

    trace.push({
      step: 1,
      action: "ingest_coingecko_onchain",
      detail: `Fetching live Solana ${cfg.mode === "new" ? "fresh long-tail pools" : "trending long-tail pools"} via CoinGecko Onchain API`
    });
    const [pools, pulse] = await Promise.all([getSolanaPools(cfg.mode), getSolanaPulse()]);

    trace.push({
      step: 2,
      action: "verify_solana_mainnet",
      detail: pulse.slot ? `Solana Mainnet Slot #${pulse.slot.toLocaleString()} · Live throughput ${pulse.tps.toLocaleString()} TPS` : "Solana RPC live check completed (fallback mode)"
    });

    let selected = [];
    let relaxed = false;
    if (cfg.intent === "trap_audit") {
      selected = pools
        .filter((p) => p.verdict === "HIGH_RISK" || p.flags.includes("THIN_LIQUIDITY_TRAP") || p.flags.includes("HIGH_FDV_OVERHANG") || p.flags.includes("EXTREME_TURNOVER_MANIA"))
        .sort((a, b) => a.tail_score - b.tail_score)
        .slice(0, 6);
      trace.push({
        step: 3,
        action: "flag_liquidity_traps",
        detail: `Isolated ${selected.length} high-risk Solana pools with thin liquidity (<$25k), FDV overhang (>80x liq), or extreme mania turnover`
      });
    } else {
      selected = pools
        .filter((p) => p.liquidity_usd >= cfg.minLiq && p.buy_ratio_24h >= cfg.minBuy && (p.fdv_to_liq === 0 || p.fdv_to_liq <= cfg.maxFdvLiq))
        .sort((a, b) => b.tail_score - a.tail_score)
        .slice(0, 6);
      if (selected.length === 0) {
        relaxed = true;
        selected = [...pools].sort((a, b) => b.tail_score - a.tail_score).slice(0, 5);
        trace.push({
          step: 3,
          action: "relax_guardrails_advisory",
          detail: `0 pools met strict floor ($${cfg.minLiq.toLocaleString()} liq, ${cfg.minBuy}% buys); inspecting top ${selected.length} closest candidates with risk flags`
        });
      } else {
        trace.push({
          step: 3,
          action: "enforce_risk_guardrails",
          detail: `Filtered ${pools.length} pools → ${selected.length} passed (>= $${cfg.minLiq.toLocaleString()} liq, >= ${cfg.minBuy}% buy flow, <= ${cfg.maxFdvLiq}x FDV/Liq)`
        });
      }
    }

    // STEP 4: Autonomous Multi-Tool Verification (Batched Solana RPC Mint/Freeze Rug Check + Live 1 SOL Jupiter Quotes)
    const candidateMints = selected.map((p) => p.base_mint).filter((m) => m && m !== SOL_MINT);
    const topQuoteMints = [...new Set(candidateMints)].slice(0, 3);

    const [securityMap, quotePairs] = await Promise.all([
      inspectTokensSecurityBatch(candidateMints),
      Promise.all(
        topQuoteMints.map(async (mint) => [mint, await getJupiterQuote({ outputMint: mint, solAmount: 1 }).catch(() => null)])
      )
    ]);
    const quoteMap = Object.fromEntries(quotePairs);

    let downgradedCount = 0;
    let verifiedCleanCount = 0;
    const verified = selected.map((p) => {
      const sec = p.base_mint ? (securityMap[p.base_mint] || null) : null;
      const q = p.base_mint ? (quoteMap[p.base_mint] || null) : null;
      const out = applyOnchainVerification(p, sec, q);
      if (out.tail_score < p.tail_score) downgradedCount += 1;
      if (sec && (sec.security_verdict === "VERIFIED_CLEAN" || sec.security_verdict === "REGULATED_ISSUER")) verifiedCleanCount += 1;
      return out;
    });

    if (cfg.intent === "trap_audit") {
      verified.sort((a, b) => a.tail_score - b.tail_score);
    } else {
      verified.sort((a, b) => b.tail_score - a.tail_score);
    }

    trace.push({
      step: 4,
      action: "verify_onchain_security_and_jupiter",
      detail: `Audited ${Object.keys(securityMap).length} SPL/Token-2022 mints on Solana RPC (${verifiedCleanCount} clean, ${downgradedCount} penalized for active Mint/Freeze or slippage) + simulated ${Object.values(quoteMap).filter(Boolean).length} live 1 SOL Jupiter routes`
    });

    let headline = "";
    if (cfg.intent === "trap_audit") {
      headline = `Flagged ${verified.length} high-risk Solana long-tail pools after on-chain Mint/Freeze & Jupiter audit (${pools.length} pools scanned).`;
    } else if (relaxed) {
      headline = `Strict guardrails filtered out all pools; showing top ${verified.length} on-chain audited Solana candidates to watch.`;
    } else {
      headline = `${verified.length} Solana pools audited end-to-end (top pick: ${verified[0]?.name || "N/A"} · TailScore ${verified[0]?.tail_score ?? 0}/100 · ${verified[0]?.execution_status || "VERIFIED"}).`;
    }

    trace.push({
      step: 5,
      action: "synthesize_execution_memo",
      detail: `Re-ranked picks with on-chain Rug Shield + Jupiter slippage guardrails (${ATTRIBUTION})`
    });

    const bullets = verified.map((p, idx) => {
      const secTag = p.onchain_security?.status === "live"
        ? `Contract: ${p.onchain_security.security_verdict} (${p.onchain_security.token_program})`
        : "Contract: Unverified";
      const qTag = p.jupiter_1sol_quote
        ? `1 SOL Slippage: ${p.jupiter_1sol_quote.price_impact_pct}% (${p.jupiter_1sol_quote.execution_guardrail})`
        : "1 SOL Quote: On-demand";
      return `${idx + 1}. **${p.name}** (${p.verdict} · TailScore ${p.tail_score}/100 · ${p.execution_status}) — Liq $${p.liquidity_usd.toLocaleString()} · 24h Vol $${p.volume_24h.toLocaleString()} · Buys ${p.buy_ratio_24h}% · ${secTag} · ${qTag}`;
    }).join("\n");

    const markdownBrief = `## TailRadar Autonomous Solana Agent Brief\n**Query:** ${prompt}\n**Network:** Solana Mainnet ${pulse.slot ? `(Slot #${pulse.slot.toLocaleString()} · ${pulse.tps} TPS)` : ""}\n**Summary:** ${headline}\n\n${bullets}\n\n*${ATTRIBUTION} · Solana Mainnet RPC · Jupiter Quote API · Not financial advice.*`;

    return res.status(200).json({
      ok: true,
      attribution: ATTRIBUTION,
      intent: cfg.intent,
      constraints_applied: { min_liquidity_usd: cfg.minLiq, min_buy_ratio: cfg.minBuy, max_fdv_to_liq: cfg.maxFdvLiq, mode: cfg.mode },
      latency_ms: Date.now() - t0,
      solana_network: pulse,
      trace,
      headline,
      picks: verified,
      markdown_brief: markdownBrief
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message, trace, attribution: ATTRIBUTION });
  }
}
