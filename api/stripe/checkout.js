import Stripe from "stripe";
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: "2024-06-20" });
const BASE_URL = process.env.BASE_URL || "";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const { kind, s3Key } = JSON.parse(req.body || "{}");
    if (!kind || !s3Key) return res.status(400).json({ error: "kind and s3Key required" });
    const priceId = kind === "photo" ? process.env.STRIPE_PRICE_ID_PHOTO : process.env.STRIPE_PRICE_ID_VIDEO;
    if (!priceId) return res.status(500).json({ error: "Missing Stripe price id env var" });

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${BASE_URL}/?success=1`,
      cancel_url: `${BASE_URL}/?cancel=1`,
      metadata: { kind, s3_key: s3Key }
    });
    res.json({ id: session.id, url: session.url });
  } catch (e) { console.error(e); res.status(500).json({ error: "Checkout failed" }); }
}