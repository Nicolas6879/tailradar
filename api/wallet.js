import { ATTRIBUTION, auditSolanaWallet } from "../lib/coingecko.js";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "public, s-maxage=30, stale-while-revalidate=90");
  if (req.method === "OPTIONS") return res.status(204).end();

  const body = req.method === "POST"
    ? (typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {}))
    : {};
  const address = String(req.query?.address || body.address || "").trim();

  if (!address) {
    return res.status(400).json({
      ok: false,
      error: "Provide a Solana wallet address via ?address=<pubkey> or POST { address }",
      attribution: ATTRIBUTION
    });
  }

  try {
    const audit = await auditSolanaWallet(address);
    return res.status(200).json(audit);
  } catch (err) {
    return res.status(400).json({ ok: false, error: err.message, attribution: ATTRIBUTION });
  }
}
