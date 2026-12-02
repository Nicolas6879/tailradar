import { ATTRIBUTION, getJupiterQuote } from "../lib/coingecko.js";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Cache-Control", "public, s-maxage=15, stale-while-revalidate=30");
  if (req.method === "OPTIONS") return res.status(204).end();

  const mint = String(req.query?.mint || "").trim();
  const rawSol = Number(req.query?.sol ?? 1);
  const sol = Number.isFinite(rawSol) ? Math.min(1000, Math.max(0.01, rawSol)) : 1;
  if (!mint) {
    return res.status(400).json({ ok: false, error: "Query parameter 'mint' is required.", attribution: ATTRIBUTION });
  }

  try {
    const quote = await getJupiterQuote({ outputMint: mint, solAmount: sol });
    return res.status(200).json({ ok: true, ...quote });
  } catch (err) {
    return res.status(400).json({ ok: false, error: err.message, attribution: ATTRIBUTION });
  }
}
