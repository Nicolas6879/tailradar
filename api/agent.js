import { ATTRIBUTION, getSolanaPools, getSolanaPulse, inspectPoolByAddress } from "../lib/coingecko.js";

export function parseConstraints(prompt = "", overrides = {}) {
  const low = prompt.toLowerCase();
  let minLiq = overrides.min_liquidity_usd ?? 50000;
  let minBuy = overrides.min_buy_ratio ?? 52;
  let maxFdvLiq = overrides.max_fdv_to_liq ?? 60;
  let mode = low.includes("new") || low.includes("fresh") || low.includes("launch") ? "new" : "trending";
  let intent = "alpha_scan";

  if (low.includes("trap") || low.includes("rug") || low.includes("danger") || low.includes("risk")) {
    intent = "trap_audit";
    minLiq = 0;
  } else if (low.includes("brief") || low.includes("digest") || low.includes("summary") || low.includes("report")) {
    intent = "daily_brief";
  }

  const mLiq = low.match(/(?:>|above|over|min|>=)\s*\$?\s*(\d+(?:\.\d+)?)\s*(k|m)?\s*(?:liq|liquidity)/i)
    || low.match(/\$(\d+(?:\.\d+)?)\s*(k|m)\s*(?:liq|liquidity)/i);
  if (mLiq) {
    let val = parseFloat(mLiq[1]);
    if (mLiq[2] === "k") val *= 1000;
    if (mLiq[2] === "m") val *= 1_000_000;
    minLiq = Math.round(val);
  }

  const mBuy = low.match(/(?:>|above|over|min|>=)\s*(\d{2})\s*%\s*(?:buy|buyers)/i);
  if (mBuy) minBuy = parseInt(mBuy[1], 10);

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
  const prompt = String(body.prompt || "Scan Solana long-tail pools above $100k liquidity with >53% buy pressure").trim();
  const guardrails = body.guardrails || {};
  const cfg = parseConstraints(prompt, guardrails);

  const trace = [];
  const t0 = Date.now();

  try {
    if (cfg.address) {
      trace.push({ step: 1, action: "resolve_solana_pool", detail: `Querying CoinGecko Onchain API for Solana pool ${cfg.address}` });
      const [pool, pulse] = await Promise.all([inspectPoolByAddress(cfg.address), getSolanaPulse()]);
      trace.push({ step: 2, action: "apply_risk_guardrails", detail: `TailScore ${pool.tail_score}/100 · Verdict ${pool.verdict} · Flags: ${pool.flags.join(", ") || "NONE"}` });
      return res.status(200).json({
        ok: true,
        attribution: ATTRIBUTION,
        intent: "direct_pool_audit",
        latency_ms: Date.now() - t0,
        solana_network: pulse,
        trace,
        headline: `${pool.name} scored ${pool.tail_score}/100 (${pool.verdict}) on live CoinGecko Onchain data.`,
        picks: [pool],
        markdown_brief: `## TailRadar Pool Audit — ${pool.name}\n- **Verdict:** ${pool.verdict} (TailScore ${pool.tail_score}/100)\n- **Liquidity:** $${pool.liquidity_usd.toLocaleString()} | **24h Vol:** $${pool.volume_24h.toLocaleString()}\n- **Buy Pressure (24h/1h):** ${pool.buy_ratio_24h}% / ${pool.buy_ratio_1h}%\n- **Flags:** ${pool.flags.join(", ") || "Clean"}\n- *${ATTRIBUTION}*`
      });
    }

    trace.push({
      step: 1,
      action: "ingest_coingecko_onchain",
      detail: `Fetching live Solana ${cfg.mode === "new" ? "new long-tail pools" : "trending long-tail pools"} via CoinGecko Onchain API`
    });
    const [pools, pulse] = await Promise.all([getSolanaPools(cfg.mode), getSolanaPulse()]);

    trace.push({
      step: 2,
      action: "verify_solana_mainnet",
      detail: pulse.slot ? `Solana Mainnet Slot #${pulse.slot.toLocaleString()} · Live throughput ${pulse.tps.toLocaleString()} TPS` : "Solana RPC live check completed (fallback mode)"
    });

    let selected = [];
    let headline = "";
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
      headline = `Flagged ${selected.length} high-risk Solana long-tail pools out of ${pools.length} live pools scanned.`;
    } else {
      selected = pools
        .filter((p) => p.liquidity_usd >= cfg.minLiq && p.buy_ratio_24h >= cfg.minBuy && (p.fdv_to_liq === 0 || p.fdv_to_liq <= cfg.maxFdvLiq))
        .sort((a, b) => b.tail_score - a.tail_score)
        .slice(0, 6);
      if (selected.length === 0) {
        selected = [...pools].sort((a, b) => b.tail_score - a.tail_score).slice(0, 5);
        trace.push({
          step: 3,
          action: "relax_guardrails_advisory",
          detail: `0 pools met strict floor ($${cfg.minLiq.toLocaleString()} liq, ${cfg.minBuy}% buys); returning top ${selected.length} closest candidates with risk flags`
        });
        headline = `Strict guardrails filtered out all pools; showing top ${selected.length} highest-scoring Solana candidates to watch.`;
      } else {
        trace.push({
          step: 3,
          action: "enforce_risk_guardrails",
          detail: `Filtered ${pools.length} pools → ${selected.length} passed (>= $${cfg.minLiq.toLocaleString()} liq, >= ${cfg.minBuy}% buy flow, <= ${cfg.maxFdvLiq}x FDV/Liq)`
        });
        headline = `${selected.length} Solana long-tail pools passed autonomous risk guardrails (top pick: ${selected[0].name} · TailScore ${selected[0].tail_score}/100).`;
      }
    }

    trace.push({
      step: 4,
      action: "synthesize_execution_memo",
      detail: `Generated structured decision memo + verified Jupiter & Solscan routing links (${ATTRIBUTION})`
    });

    const bullets = selected.map((p, idx) =>
      `${idx + 1}. **${p.name}** (${p.verdict} · TailScore ${p.tail_score}/100) — Liq $${p.liquidity_usd.toLocaleString()} · 24h Vol $${p.volume_24h.toLocaleString()} (${p.velocity_ratio}x) · Buys ${p.buy_ratio_24h}% · 24h ${p.change_24h > 0 ? "+" : ""}${p.change_24h}%`
    ).join("\n");

    const markdownBrief = `## TailRadar Autonomous Solana Agent Brief\n**Query:** ${prompt}\n**Network:** Solana Mainnet ${pulse.slot ? `(Slot #${pulse.slot.toLocaleString()} · ${pulse.tps} TPS)` : ""}\n**Summary:** ${headline}\n\n${bullets}\n\n*${ATTRIBUTION} · Not financial advice.*`;

    return res.status(200).json({
      ok: true,
      attribution: ATTRIBUTION,
      intent: cfg.intent,
      constraints_applied: { min_liquidity_usd: cfg.minLiq, min_buy_ratio: cfg.minBuy, max_fdv_to_liq: cfg.maxFdvLiq, mode: cfg.mode },
      latency_ms: Date.now() - t0,
      solana_network: pulse,
      trace,
      headline,
      picks: selected,
      markdown_brief: markdownBrief
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message, trace, attribution: ATTRIBUTION });
  }
}
