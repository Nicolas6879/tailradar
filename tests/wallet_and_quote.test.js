import test from "node:test";
import assert from "node:assert/strict";
import {
  ATTRIBUTION,
  SPL_TOKEN_PROGRAM,
  TOKEN_2022_PROGRAM,
  auditSolanaWallet,
  getJupiterQuote,
  inspectPoolByAddress
} from "../lib/coingecko.js";

const SOL_MINT = "So11111111111111111111111111111111111111112";
const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const JUP_MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const TOK22_MINT = "Tok22Mint1111111111111111111111111111111111";
const TRAP_MINT = "TrapMint11111111111111111111111111111111111";
const DUST_MINT = "DustMint11111111111111111111111111111111111";
const VALID_WALLET = "5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9";

function withMockFetch(mockFn, run) {
  const orig = globalThis.fetch;
  globalThis.fetch = mockFn;
  return Promise.resolve().then(run).finally(() => {
    globalThis.fetch = orig;
  });
}

function jsonResp(obj, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => obj
  };
}

test("auditSolanaWallet: aggregates duplicate SPL accounts, flags trap exposure, and computes health score", async () => {
  await withMockFetch(async (url, opts) => {
    if (url.includes("mainnet-beta.solana.com")) {
      const req = JSON.parse(opts.body);
      if (req.method === "getBalance") return jsonResp({ result: { value: 10_000_000_000 } }); // 10 SOL
      if (req.method === "getTokenAccountsByOwner") {
        const prog = req.params[1]?.programId;
        if (prog === TOKEN_2022_PROGRAM) return jsonResp({ result: { value: [] } });
        return jsonResp({
          result: {
            value: [
              { account: { data: { parsed: { info: { mint: JUP_MINT, tokenAmount: { uiAmount: 500 } } } } } },
              { account: { data: { parsed: { info: { mint: JUP_MINT, tokenAmount: { uiAmount: 500 } } } } } }, // duplicate account aggregated -> 1000 JUP
              { account: { data: { parsed: { info: { mint: TRAP_MINT, tokenAmount: { uiAmount: 10000 } } } } } },
              { account: { data: { parsed: { info: { mint: DUST_MINT, tokenAmount: { uiAmount: 99 } } } } } },
              { account: { data: { parsed: { info: { mint: "ZeroBal111111111111111111111111111111111111", tokenAmount: { uiAmount: 0 } } } } } }
            ]
          }
        });
      }
    }
    if (url.includes("tokens/multi/")) {
      return jsonResp({
        data: [
          { attributes: { address: SOL_MINT, symbol: "SOL", name: "Solana", price_usd: "100", total_reserve_in_usd: "500000000", fdv_usd: "60000000000", volume_usd: { h24: "1000000000" } } },
          { attributes: { address: JUP_MINT, symbol: "JUP", name: "Jupiter", price_usd: "0.50", total_reserve_in_usd: "4000000", fdv_usd: "5000000000", volume_usd: { h24: "12000000" } } },
          { attributes: { address: TRAP_MINT, symbol: "RUG", name: "Thin Rug", price_usd: "0.10", total_reserve_in_usd: "8000", fdv_usd: "5000000", volume_usd: { h24: "1200" } } }
        ]
      });
    }
    throw new Error("Unexpected URL: " + url);
  }, async () => {
    const res = await auditSolanaWallet(VALID_WALLET);
    assert.equal(res.ok, true);
    assert.equal(res.attribution, ATTRIBUTION);
    assert.equal(res.sol_balance, 10);
    assert.equal(res.sol_value_usd, 1000);
    assert.equal(res.total_spl_accounts, 3); // zero-balance filtered out; JUP deduped
    assert.equal(res.unpriced_or_illiquid_count, 1); // DUST_MINT
    assert.equal(res.total_valued_usd, 2500); // $1000 SOL + $500 JUP + $1000 TRAP
    assert.equal(res.trap_exposure_usd, 1000);
    assert.equal(res.trap_exposure_pct, 40);
    assert.equal(res.wallet_health_score, 38);
    const trap = res.holdings.find((h) => h.symbol === "RUG");
    assert.equal(trap.risk, "HIGH_RISK");
    assert.equal(trap.token_program, "SPL");
    assert.ok(trap.flags.includes("THIN_LIQUIDITY_TRAP"));
    assert.ok(trap.flags.includes("ILLIQUID_EXIT_RISK"));
  });
});

test("auditSolanaWallet: scans Token-2022 + prevents 10B-unit spam dust from crowding out USDC/Token-2022 holdings", async () => {
  const spamAccounts = Array.from({ length: 40 }, (_, i) => ({
    account: { data: { parsed: { info: { mint: `Spam${String(i).padStart(2, "0")}111111111111111111111111111111111111`, tokenAmount: { uiAmount: 10_000_000_000 + i } } } } }
  }));

  await withMockFetch(async (url, opts) => {
    if (url.includes("mainnet-beta.solana.com")) {
      const req = JSON.parse(opts.body);
      if (req.method === "getBalance") return jsonResp({ result: { value: 1_000_000_000 } });
      if (req.method === "getTokenAccountsByOwner") {
        const prog = req.params[1]?.programId;
        if (prog === SPL_TOKEN_PROGRAM) {
          return jsonResp({
            result: {
              value: [
                ...spamAccounts,
                { account: { data: { parsed: { info: { mint: USDC_MINT, tokenAmount: { uiAmount: 500 } } } } } }
              ]
            }
          });
        }
        if (prog === TOKEN_2022_PROGRAM) {
          return jsonResp({
            result: {
              value: [
                { account: { data: { parsed: { info: { mint: TOK22_MINT, tokenAmount: { uiAmount: 200 } } } } } }
              ]
            }
          });
        }
      }
    }
    if (url.includes("tokens/multi/")) {
      const data = [];
      if (url.includes(SOL_MINT)) data.push({ attributes: { address: SOL_MINT, symbol: "SOL", name: "Solana", price_usd: "100", total_reserve_in_usd: "500000000", fdv_usd: "60000000000", volume_usd: { h24: "1000000000" } } });
      if (url.includes(USDC_MINT)) data.push({ attributes: { address: USDC_MINT, symbol: "USDC", name: "USD Coin", price_usd: "1.0", total_reserve_in_usd: "900000000", fdv_usd: "8000000000", volume_usd: { h24: "900000000" } } });
      if (url.includes(TOK22_MINT)) data.push({ attributes: { address: TOK22_MINT, symbol: "T22", name: "Modern T22", price_usd: "2.0", total_reserve_in_usd: "300000", fdv_usd: "3000000", volume_usd: { h24: "150000" } } });
      return jsonResp({ data });
    }
    throw new Error("Unexpected URL: " + url);
  }, async () => {
    const res = await auditSolanaWallet(VALID_WALLET);
    assert.equal(res.spl_legacy_accounts, 41);
    assert.equal(res.token_2022_accounts, 1);
    assert.equal(res.total_spl_accounts, 42);
    assert.equal(res.holdings.length, 2);
    assert.equal(res.holdings[0].symbol, "USDC");
    assert.equal(res.holdings[0].value_usd, 500);
    assert.equal(res.holdings[0].token_program, "SPL");
    assert.equal(res.holdings[1].symbol, "T22");
    assert.equal(res.holdings[1].value_usd, 400);
    assert.equal(res.holdings[1].token_program, "Token-2022");
  });
});

test("auditSolanaWallet: handles SOL-only wallet (0 SPL accounts) cleanly", async () => {
  await withMockFetch(async (url, opts) => {
    if (url.includes("mainnet-beta.solana.com")) {
      const req = JSON.parse(opts.body);
      if (req.method === "getBalance") return jsonResp({ result: { value: 2_500_000_000 } });
      return jsonResp({ result: { value: [] } });
    }
    return jsonResp({ data: [{ attributes: { address: SOL_MINT, symbol: "SOL", price_usd: "80" } }] });
  }, async () => {
    const res = await auditSolanaWallet(VALID_WALLET);
    assert.equal(res.sol_balance, 2.5);
    assert.equal(res.sol_value_usd, 200);
    assert.equal(res.total_spl_accounts, 0);
    assert.equal(res.token_2022_accounts, 0);
    assert.deepEqual(res.holdings, []);
    assert.equal(res.wallet_health_score, 92);
  });
});

test("auditSolanaWallet: rejects invalid/malformed wallet addresses", async () => {
  await assert.rejects(() => auditSolanaWallet(""), /valid Solana wallet/i);
  await assert.rejects(() => auditSolanaWallet("short123"), /valid Solana wallet/i);
  await assert.rejects(() => auditSolanaWallet("0OIl" + "1".repeat(40)), /valid Solana wallet/i);
});

test("getJupiterQuote: classifies CLEAN_ROUTE, MODERATE_SLIPPAGE, and HIGH_SLIPPAGE_ABORT + clamps solAmount", async () => {
  for (const [impact, expected] of [["0.002", "CLEAN_ROUTE"], ["0.018", "MODERATE_SLIPPAGE"], ["0.045", "HIGH_SLIPPAGE_ABORT"]]) {
    let seenUrl = "";
    await withMockFetch(async (url) => {
      if (url.includes("jup.ag")) {
        seenUrl = url;
        return jsonResp({
          outAmount: "500000000",
          priceImpactPct: impact,
          routePlan: [{ swapInfo: { label: "Raydium" } }, { swapInfo: { label: "Orca" } }]
        });
      }
      return jsonResp({
        data: [
          { attributes: { address: SOL_MINT, symbol: "SOL", price_usd: "100", decimals: 9 } },
          { attributes: { address: JUP_MINT, symbol: "JUP", price_usd: "0.20", decimals: 6, total_reserve_in_usd: "2500000" } }
        ]
      });
    }, async () => {
      const q = await getJupiterQuote({ outputMint: JUP_MINT, solAmount: -10 }); // clamped to 0.01 SOL
      assert.equal(q.attribution, ATTRIBUTION);
      assert.equal(q.execution_guardrail, expected);
      assert.equal(q.input_amount_sol, 0.01);
      assert.match(seenUrl, /amount=10000000/);
      assert.equal(q.hops, 2);
      assert.deepEqual(q.route_dexes, ["Raydium", "Orca"]);
    });
  }
});

test("getJupiterQuote & inspectPoolByAddress: reject SOL-to-SOL and malformed mints/pools", async () => {
  await assert.rejects(() => getJupiterQuote({ outputMint: SOL_MINT }), /cannot be wrapped SOL/i);
  await assert.rejects(() => getJupiterQuote({ outputMint: "bad" }), /valid Solana output token mint/i);
  await assert.rejects(() => inspectPoolByAddress("short"), /valid Solana pool address/i);
});
