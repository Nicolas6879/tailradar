import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import mcpHandler from "../api/mcp.js";
import agentHandler, { parseConstraints } from "../api/agent.js";
import walletHandler from "../api/wallet.js";
import quoteHandler from "../api/quote.js";
import securityHandler from "../api/security.js";
import { ATTRIBUTION } from "../lib/coingecko.js";

function createMockRes() {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    ended: false,
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(obj) { this.body = obj; return this; },
    end() { this.ended = true; return this; }
  };
  return res;
}

test("parseConstraints: accurately parses natural language without misclassifying 'low risk' as trap_audit", () => {
  const c1 = parseConstraints("Find organic Solana pools above $150k liquidity with >60% buyers");
  assert.equal(c1.minLiq, 150000);
  assert.equal(c1.minBuy, 60);
  assert.equal(c1.mode, "trending");
  assert.equal(c1.intent, "alpha_scan");

  // Regression test for live bug: 'low risk' + 'min liquidity $50000' MUST remain alpha_scan with $50k floor!
  const cLowRisk = parseConstraints("low risk high volume solana pools min liquidity $50000");
  assert.equal(cLowRisk.intent, "alpha_scan");
  assert.equal(cLowRisk.minLiq, 50000);

  const cCommas = parseConstraints("avoid traps and rugs with liquidity >= $75,000 and buy ratio >= 56% max fdv 40x");
  assert.equal(cCommas.intent, "alpha_scan");
  assert.equal(cCommas.minLiq, 75000);
  assert.equal(cCommas.minBuy, 56);
  assert.equal(cCommas.maxFdvLiq, 40);

  const c2 = parseConstraints("Scan fresh new launches over $2.5m liquidity");
  assert.equal(c2.mode, "new");
  assert.equal(c2.minLiq, 2500000);

  const c3 = parseConstraints("Detect high-risk liquidity traps and rug risks now");
  assert.equal(c3.intent, "trap_audit");
  assert.equal(c3.minLiq, 0);

  const c4 = parseConstraints("Audit pool 5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9");
  assert.equal(c4.address, "5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9");
});

test("MCP endpoint: supports GET manifest, initialize, notifications/initialized, ping, and tools/list with all 8 Solana tools", async () => {
  const resGet = createMockRes();
  await mcpHandler({ method: "GET" }, resGet);
  assert.equal(resGet.statusCode, 200);
  assert.equal(resGet.body.attribution, ATTRIBUTION);
  assert.equal(resGet.body.tools.length, 8);

  const resInit = createMockRes();
  await mcpHandler({ method: "POST", body: { jsonrpc: "2.0", id: 7, method: "initialize" } }, resInit);
  assert.equal(resInit.body.id, 7);
  assert.equal(resInit.body.result.serverInfo.name, "tailradar-solana-mcp");
  assert.equal(resInit.body.result.serverInfo.version, "2.5.0");

  // Standard MCP notification without id -> 204 No Content
  const resNotif = createMockRes();
  await mcpHandler({ method: "POST", body: { jsonrpc: "2.0", method: "notifications/initialized" } }, resNotif);
  assert.equal(resNotif.statusCode, 204);
  assert.equal(resNotif.ended, true);

  // Ping check
  const resPing = createMockRes();
  await mcpHandler({ method: "POST", body: { jsonrpc: "2.0", id: 9, method: "ping" } }, resPing);
  assert.equal(resPing.statusCode, 200);
  assert.deepEqual(resPing.body.result, {});

  const resList = createMockRes();
  await mcpHandler({ method: "POST", body: { jsonrpc: "2.0", id: 8, method: "tools/list" } }, resList);
  const names = resList.body.result.tools.map((t) => t.name);
  assert.deepEqual(names, [
    "scan_solana_longtail",
    "detect_liquidity_traps",
    "evaluate_pool_risk",
    "inspect_token_security",
    "get_pool_ohlcv_metrics",
    "audit_solana_wallet",
    "get_jupiter_swap_quote",
    "get_solana_network_pulse"
  ]);
});

test("MCP endpoint: returns clean JSON-RPC 2.0 errors on malformed JSON, invalid objects, and unknown tools", async () => {
  const rBadJson = createMockRes();
  await mcpHandler({ method: "POST", body: "{broken-json" }, rBadJson);
  assert.equal(rBadJson.statusCode, 400);
  assert.equal(rBadJson.body.error.code, -32700);

  const rArray = createMockRes();
  await mcpHandler({ method: "POST", body: [] }, rArray);
  assert.equal(rArray.statusCode, 400);
  assert.equal(rArray.body.error.code, -32600);

  const rUnknownMethod = createMockRes();
  await mcpHandler({ method: "POST", body: { jsonrpc: "2.0", id: 2, method: "nope/test" } }, rUnknownMethod);
  assert.equal(rUnknownMethod.body.error.code, -32601);

  const rUnknownTool = createMockRes();
  await mcpHandler({ method: "POST", body: { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "nonexistent" } } }, rUnknownTool);
  assert.equal(rUnknownTool.body.error.code, -32601);

  const rBadWallet = createMockRes();
  await mcpHandler({ method: "POST", body: { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "audit_solana_wallet", arguments: { wallet_address: "bad" } } } }, rBadWallet);
  assert.equal(rBadWallet.body.result.isError, true);

  const rBadMint = createMockRes();
  await mcpHandler({ method: "POST", body: { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "inspect_token_security", arguments: { mint_address: "bad" } } } }, rBadMint);
  assert.equal(rBadMint.body.result.isError, true);

  const rPut = createMockRes();
  await mcpHandler({ method: "PUT" }, rPut);
  assert.equal(rPut.statusCode, 405);
});

test("API handlers: reject malformed JSON, wrong methods, and missing query params with CoinGecko attribution", async () => {
  const rAgentGet = createMockRes();
  await agentHandler({ method: "GET" }, rAgentGet);
  assert.equal(rAgentGet.statusCode, 405);

  const rAgentBad = createMockRes();
  await agentHandler({ method: "POST", body: "{invalid" }, rAgentBad);
  assert.equal(rAgentBad.statusCode, 400);
  assert.equal(rAgentBad.body.attribution, ATTRIBUTION);

  const rWalletMissing = createMockRes();
  await walletHandler({ method: "GET", query: {} }, rWalletMissing);
  assert.equal(rWalletMissing.statusCode, 400);
  assert.equal(rWalletMissing.body.attribution, ATTRIBUTION);

  const rQuoteMissing = createMockRes();
  await quoteHandler({ method: "GET", query: {} }, rQuoteMissing);
  assert.equal(rQuoteMissing.statusCode, 400);
  assert.equal(rQuoteMissing.body.attribution, ATTRIBUTION);

  const rSecMethod = createMockRes();
  await securityHandler({ method: "POST", query: {} }, rSecMethod);
  assert.equal(rSecMethod.statusCode, 405);
  assert.equal(rSecMethod.body.attribution, ATTRIBUTION);

  const rSecMissing = createMockRes();
  await securityHandler({ method: "GET", query: {} }, rSecMissing);
  assert.equal(rSecMissing.statusCode, 400);
  assert.equal(rSecMissing.body.attribution, ATTRIBUTION);

  const rSecInvalid = createMockRes();
  await securityHandler({ method: "GET", query: { mint: "invalid_mint" } }, rSecInvalid);
  assert.equal(rSecInvalid.statusCode, 400);
  assert.equal(rSecInvalid.body.attribution, ATTRIBUTION);
});

test("Hackathon compliance: mandatory CoinGecko attribution present, XSS escaping present, & zero leaked API keys in repo", () => {
  const root = path.resolve(process.cwd());
  const html = fs.readFileSync(path.join(root, "public", "index.html"), "utf-8");
  const llms = fs.readFileSync(path.join(root, "public", "llms.txt"), "utf-8");
  const lib = fs.readFileSync(path.join(root, "lib", "coingecko.js"), "utf-8");

  assert.ok(html.includes("Data by CoinGecko API"), "index.html must include mandatory CoinGecko attribution");
  assert.ok(html.includes("escHtml("), "index.html must sanitize untrusted DEX token names against XSS");
  assert.ok(llms.includes("Data by CoinGecko API"), "llms.txt must include mandatory CoinGecko attribution");
  assert.ok(lib.includes("Data by CoinGecko API"), "lib/coingecko.js must export mandatory CoinGecko attribution");

  for (const [name, content] of [["index.html", html], ["llms.txt", llms], ["coingecko.js", lib]]) {
    assert.doesNotMatch(content, /CG-[A-Za-z0-9]{16,}/, `Potential leaked CoinGecko API key in ${name}`);
  }
});
