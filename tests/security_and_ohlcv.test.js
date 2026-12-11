import test from "node:test";
import assert from "node:assert/strict";
import {
  SPL_TOKEN_PROGRAM,
  TOKEN_2022_PROGRAM,
  analyzeOhlcvCandles,
  applyOnchainVerification,
  evaluateMintAccountSecurity,
  getOnchainConfig
} from "../lib/coingecko.js";

const JUP_MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const RUG_MINT = "RugMint111111111111111111111111111111111111";

test("evaluateMintAccountSecurity: marks revoked SPL mint as VERIFIED_CLEAN (100)", () => {
  const res = evaluateMintAccountSecurity(JUP_MINT, {
    owner: SPL_TOKEN_PROGRAM,
    data: {
      parsed: {
        info: {
          decimals: 6,
          supply: "1000000000000",
          mintAuthority: null,
          freezeAuthority: null,
          isInitialized: true
        }
      }
    }
  });
  assert.equal(res.token_program, "SPL");
  assert.equal(res.mint_authority_active, false);
  assert.equal(res.freeze_authority_active, false);
  assert.equal(res.security_verdict, "VERIFIED_CLEAN");
  assert.equal(res.security_score, 100);
  assert.deepEqual(res.security_flags, []);
});

test("evaluateMintAccountSecurity: flags active Freeze Authority & Token-2022 Permanent Delegate as RUG_RISK", () => {
  const res = evaluateMintAccountSecurity(RUG_MINT, {
    owner: TOKEN_2022_PROGRAM,
    data: {
      parsed: {
        info: {
          decimals: 6,
          supply: "1000000000000",
          mintAuthority: "DevAuth111111111111111111111111111111111111",
          freezeAuthority: "DevAuth111111111111111111111111111111111111",
          extensions: [
            { extension: "permanentDelegate", state: { delegate: "DevAuth111111111111111111111111111111111111" } },
            { extension: "transferFeeConfig", state: { newerTransferFee: { transferFeeBasisPoints: 800 } } }
          ]
        }
      }
    }
  }, [
    { amount: "420000000000" },
    { amount: "400000000000" }
  ]);
  assert.equal(res.token_program, "Token-2022");
  assert.equal(res.security_verdict, "RUG_RISK");
  assert.equal(res.permanent_delegate_active, true);
  assert.equal(res.transfer_fee_bps, 800);
  assert.equal(res.largest_holder_pct, 42);
  assert.equal(res.top10_holder_pct, 82);
  assert.ok(res.security_flags.includes("FREEZE_AUTHORITY_ACTIVE"));
  assert.ok(res.security_flags.includes("MINT_AUTHORITY_ACTIVE"));
  assert.ok(res.security_flags.includes("PERMANENT_DELEGATE_ACTIVE"));
  assert.ok(res.security_flags.includes("HIGH_TRANSFER_FEE_TAX"));
  assert.ok(res.security_flags.includes("SINGLE_WHALE_DOMINANCE"));
  assert.equal(res.security_score, 0);
});

test("evaluateMintAccountSecurity: treats USDC regulated issuer authorities as REGULATED_ISSUER, not memecoin rug", () => {
  const res = evaluateMintAccountSecurity(USDC_MINT, {
    owner: SPL_TOKEN_PROGRAM,
    data: {
      parsed: {
        info: {
          decimals: 6,
          supply: "8000000000000000",
          mintAuthority: "BJE5MMbqXjVwjAF7oxwPYXnTXDyspzZyt4vwenNw5ruG",
          freezeAuthority: "7dGbd2QZcCKcTndnHcTL8q7SMVXAkp688NTQYwrRCrar"
        }
      }
    }
  });
  assert.equal(res.is_regulated_issuer, true);
  assert.equal(res.security_verdict, "REGULATED_ISSUER");
  assert.ok(res.security_flags.includes("REGULATED_ISSUER_AUTHORITY"));
  assert.equal(res.security_score, 100);
});

test("evaluateMintAccountSecurity: degrades gracefully on missing RPC account", () => {
  const res = evaluateMintAccountSecurity(RUG_MINT, null);
  assert.equal(res.status, "unverified");
  assert.equal(res.security_verdict, "UNVERIFIED");
  assert.ok(res.security_flags.includes("MINT_ACCOUNT_UNAVAILABLE"));
});

test("analyzeOhlcvCandles: detects HEALTHY_UPTREND, PUMP_DUMP_WICK, and handles empty candles cleanly", () => {
  // Healthy uptrend: 12 hourly candles climbing from 1.00 to 1.22 with rising volume in last 6h
  const uptrend = [];
  for (let i = 0; i < 12; i++) {
    const p = 1.0 + i * 0.02;
    const vol = i >= 6 ? 20000 : 5000;
    uptrend.push([1700000000 + i * 3600, p, p + 0.01, p - 0.01, p + 0.015, vol]);
  }
  const rUp = analyzeOhlcvCandles(uptrend.reverse()); // newest-first like CoinGecko API
  assert.equal(rUp.candles_count, 12);
  assert.equal(rUp.structure_verdict, "HEALTHY_UPTREND");
  assert.ok(rUp.drawdown_from_24h_high_pct < 5);
  assert.ok(rUp.flags.includes("VOLUME_ACCELERATING"));

  // Pump-and-dump wick: spiked to 2.00 then crashed to 0.90 (-55% drawdown)
  const wick = [
    [1700007200, 1.1, 1.15, 0.85, 0.9, 10000],
    [1700003600, 1.0, 2.0, 1.0, 1.1, 250000],
    [1700000000, 1.0, 1.05, 0.98, 1.0, 5000]
  ];
  const rWick = analyzeOhlcvCandles(wick);
  assert.equal(rWick.structure_verdict, "PUMP_DUMP_WICK");
  assert.equal(rWick.drawdown_from_24h_high_pct, 55);
  assert.ok(rWick.flags.includes("PUMP_DUMP_WICK"));

  // Empty edge case
  const rEmpty = analyzeOhlcvCandles([]);
  assert.equal(rEmpty.structure_verdict, "INSUFFICIENT_HISTORY");
  assert.equal(rEmpty.candles_count, 0);
});

test("applyOnchainVerification: approves clean routes and blocks hidden Freeze rugs or high-slippage routes", () => {
  const basePool = { name: "ALPHA / SOL", tail_score: 86, verdict: "PASS", flags: ["ORGANIC_ACCUMULATION"] };

  const cleanSec = { status: "live", is_regulated_issuer: false, mint_authority_active: false, freeze_authority_active: false, permanent_delegate_active: false, transfer_fee_bps: 0, security_verdict: "VERIFIED_CLEAN", security_flags: [] };
  const cleanQuote = { execution_guardrail: "CLEAN_ROUTE", price_impact_pct: 0.15 };

  const approved = applyOnchainVerification(basePool, cleanSec, cleanQuote);
  assert.equal(approved.execution_status, "APPROVED_EXECUTION");
  assert.equal(approved.verdict, "PASS");
  assert.equal(approved.tail_score, 90);

  const freezeRug = { ...cleanSec, freeze_authority_active: true, security_verdict: "RUG_RISK", security_flags: ["FREEZE_AUTHORITY_ACTIVE"] };
  const blockedRug = applyOnchainVerification(basePool, freezeRug, cleanQuote);
  assert.equal(blockedRug.verdict, "HIGH_RISK");
  assert.ok(blockedRug.tail_score <= 35);
  assert.equal(blockedRug.execution_status, "BLOCKED_ONCHAIN_RUG_RISK");
  assert.ok(blockedRug.flags.includes("FREEZE_AUTHORITY_ACTIVE"));

  const highSlip = { execution_guardrail: "HIGH_SLIPPAGE_ABORT", price_impact_pct: 6.4 };
  const blockedSlip = applyOnchainVerification(basePool, cleanSec, highSlip);
  assert.equal(blockedSlip.verdict, "HIGH_RISK");
  assert.ok(blockedSlip.tail_score <= 52);
  assert.equal(blockedSlip.execution_status, "BLOCKED_SLIPPAGE");
  assert.ok(blockedSlip.flags.includes("HIGH_SLIPPAGE_ABORT"));
});

test("getOnchainConfig: routes to official CoinGecko Pro v3 Onchain endpoint when COINGECKO_PRO=true and key is set", () => {
  const prevKey = process.env.COINGECKO_API_KEY;
  const prevPro = process.env.COINGECKO_PRO;
  try {
    delete process.env.COINGECKO_API_KEY;
    delete process.env.COINGECKO_PRO;
    const pub = getOnchainConfig();
    assert.equal(pub.tier, "coingecko_public_onchain");
    assert.match(pub.baseUrl, /geckoterminal\.com/);

    process.env.COINGECKO_API_KEY = "dummy-test-key";
    process.env.COINGECKO_PRO = "true";
    const pro = getOnchainConfig();
    assert.equal(pro.tier, "coingecko_pro_v3_onchain");
    assert.equal(pro.baseUrl, "https://pro-api.coingecko.com/api/v3/onchain/networks/solana");
    assert.equal(pro.headers["x-cg-pro-api-key"], "dummy-test-key");
  } finally {
    if (prevKey === undefined) delete process.env.COINGECKO_API_KEY; else process.env.COINGECKO_API_KEY = prevKey;
    if (prevPro === undefined) delete process.env.COINGECKO_PRO; else process.env.COINGECKO_PRO = prevPro;
  }
});
