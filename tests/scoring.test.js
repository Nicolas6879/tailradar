import test from "node:test";
import assert from "node:assert/strict";
import { ATTRIBUTION, buildWhyItMoved, scorePool } from "../lib/coingecko.js";

function makeRawPool(overrides = {}) {
  return {
    id: overrides.id ?? "solana_PoolAddr11111111111111111111111111111111",
    attributes: {
      name: "ALPHA / SOL",
      address: "PoolAddr11111111111111111111111111111111",
      pool_created_at: new Date(Date.now() - 72 * 3600 * 1000).toISOString(),
      base_token_price_usd: "0.0425",
      reserve_in_usd: "600000",
      fdv_usd: "4800000",
      market_cap_usd: "4200000",
      volume_usd: { m5: "45000", h1: "420000", h24: "3600000" },
      price_change_percentage: { m5: "2.1", h1: "14.5", h24: "38.2" },
      transactions: {
        h24: { buys: 1240, sells: 760 },
        h1: { buys: 210, sells: 110 }
      },
      ...(overrides.attributes || {})
    },
    relationships: {
      dex: { data: { id: "raydium" } },
      base_token: { data: { id: "solana_JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" } },
      ...(overrides.relationships || {})
    }
  };
}

test("scorePool: strong organic pool passes guardrails with ORGANIC_ACCUMULATION & ORGANIC_BREAKOUT", () => {
  const scored = scorePool(makeRawPool(), "trending");
  assert.equal(scored.verdict, "PASS");
  assert.ok(scored.tail_score >= 85, `Expected score >= 85, got ${scored.tail_score}`);
  assert.ok(scored.flags.includes("ORGANIC_ACCUMULATION"));
  assert.equal(scored.why_it_moved.regime, "ORGANIC_BREAKOUT");
  assert.ok(scored.why_it_moved.vol_accel_1h >= 2.0);
  assert.equal(scored.base_mint, "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN");
  assert.equal(scored.links.jupiter, "https://jup.ag/swap/SOL-JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN");
});

test("scorePool: thin liquidity (<$25k) triggers hard cap <=42 and THIN_LIQUIDITY_TRAP even on huge pump", () => {
  const scored = scorePool(makeRawPool({
    attributes: {
      reserve_in_usd: "12000",
      fdv_usd: "900000",
      volume_usd: { m5: "15000", h1: "80000", h24: "300000" },
      price_change_percentage: { m5: "40", h1: "180", h24: "520" },
      transactions: { h24: { buys: 900, sells: 100 }, h1: { buys: 250, sells: 20 } }
    }
  }));
  assert.equal(scored.verdict, "HIGH_RISK");
  assert.ok(scored.tail_score <= 42, `Expected capped score <= 42, got ${scored.tail_score}`);
  assert.ok(scored.flags.includes("THIN_LIQUIDITY_TRAP"));
  assert.equal(scored.why_it_moved.regime, "THIN_LIQUIDITY_SPIKE");
});

test("scorePool: detects DISTRIBUTION_REVERSAL when 24h is up >15% but 1h buyers collapse below 47%", () => {
  const scored = scorePool(makeRawPool({
    attributes: {
      reserve_in_usd: "220000",
      fdv_usd: "3000000",
      volume_usd: { m5: "5000", h1: "90000", h24: "2400000" },
      price_change_percentage: { m5: "-4.2", h1: "-6.5", h24: "42.0" },
      transactions: { h24: { buys: 620, sells: 500 }, h1: { buys: 40, sells: 65 } }
    }
  }));
  assert.equal(scored.why_it_moved.regime, "DISTRIBUTION_REVERSAL");
  assert.match(scored.why_it_moved.summary, /distribution warning/i);
});

test("scorePool: detects DIP_ACCUMULATION when 24h is down >15% while 1h buy share >= 56%", () => {
  const scored = scorePool(makeRawPool({
    attributes: {
      reserve_in_usd: "300000",
      fdv_usd: "4000000",
      volume_usd: { m5: "4000", h1: "80000", h24: "2000000" },
      price_change_percentage: { m5: "1.2", h1: "3.1", h24: "-22.5" },
      transactions: { h24: { buys: 480, sells: 520 }, h1: { buys: 64, sells: 36 } }
    }
  }));
  assert.equal(scored.why_it_moved.regime, "DIP_ACCUMULATION");
});

test("scorePool: flags EXTREME_TURNOVER_MANIA (>60x) and HIGH_FDV_OVERHANG (>80x)", () => {
  const scored = scorePool(makeRawPool({
    attributes: {
      reserve_in_usd: "50000",
      fdv_usd: "9000000",
      volume_usd: { m5: "100000", h1: "500000", h24: "4500000" },
      transactions: { h24: { buys: 500, sells: 500 }, h1: { buys: 50, sells: 50 } }
    }
  }));
  assert.ok(scored.flags.includes("EXTREME_TURNOVER_MANIA"));
  assert.ok(scored.flags.includes("HIGH_FDV_OVERHANG"));
  assert.equal(scored.velocity_ratio, 90);
  assert.equal(scored.fdv_to_liq, 180);
});

test("scorePool: caps score <=38 on LOW_PARTICIPATION (<20 txns)", () => {
  const scored = scorePool(makeRawPool({
    attributes: {
      reserve_in_usd: "200000",
      transactions: { h24: { buys: 12, sells: 3 }, h1: { buys: 2, sells: 0 } }
    }
  }));
  assert.ok(scored.flags.includes("LOW_PARTICIPATION"));
  assert.ok(scored.tail_score <= 38);
  assert.equal(scored.verdict, "HIGH_RISK");
});

test("scorePool: handles empty/null/NaN fields safely without throwing or NaN outputs", () => {
  const scored = scorePool({ id: "empty", attributes: { reserve_in_usd: "not-a-number", fdv_usd: null } });
  assert.equal(scored.liquidity_usd, 0);
  assert.equal(scored.fdv_usd, 0);
  assert.equal(scored.velocity_ratio, 0);
  assert.equal(scored.buy_ratio_24h, 50);
  assert.ok(Number.isFinite(scored.tail_score));
  assert.equal(scored.verdict, "HIGH_RISK");
  assert.equal(typeof scored.why_it_moved.summary, "string");
});

test("buildWhyItMoved: tags fresh pools younger than 24h accurately", () => {
  const fresh = scorePool(makeRawPool({
    attributes: { pool_created_at: new Date(Date.now() - 3 * 3600 * 1000).toISOString() }
  }), "new");
  assert.ok(fresh.why_it_moved.pool_age_hours < 24);
  assert.match(fresh.why_it_moved.summary, /fresh launch/i);
  assert.equal(ATTRIBUTION, "Data by CoinGecko API");
});
