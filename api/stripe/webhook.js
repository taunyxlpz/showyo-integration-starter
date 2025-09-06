import Stripe from "stripe";
import { s3, moveObject, moderateS3Object, keyToPublicUrl, invalidatePlaylist, listApproved } from "../_lib/aws.js";
import { PutObjectCommand } from "@aws-sdk/client-s3";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: "2024-06-20" });
const S3_BUCKET = process.env.S3_BUCKET;

function readRawBody(req) { return new Promise((resolve, reject) => { const chunks=[]; req.on("data",c=>chunks.push(c)); req.on("end",()=>resolve(Buffer.concat(chunks))); req.on("error",reject); }); }
export const config = { api: { bodyParser: false } };

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).send("Method not allowed");
  let event;
  try {
    const raw = await readRawBody(req);
    event = stripe.webhooks.constructEvent(raw, req.headers["stripe-signature"], process.env.STRIPE_WEBHOOK_SECRET);
  } catch (e) { console.error("Webhook verify failed", e); return res.status(400).send(`Webhook Error: ${e.message}`); }

  try {
    if (event.type === "checkout.session.completed") {
      const s = event.data.object;
      const kind = s.metadata?.kind;
      const s3Key = s.metadata?.s3_key;
      if (kind && s3Key) {
        const mod = await moderateS3Object({ key: s3Key });
        const file = s3Key.split("/").pop();
        if (mod.allowed) {
          await moveObject({ sourceKey: s3Key, destKey: `approved/${kind}/${file}` });
        } else {
          await moveObject({ sourceKey: s3Key, destKey: `rejected/${kind}/${file}` });
        }
        await rebuildPlaylist();
      }
    }
    res.json({ received: true });
  } catch (e) { console.error(e); res.status(500).send("Webhook handler error"); }
}

async function rebuildPlaylist() {
  const items = await listApproved();
  const photo = parseInt(process.env.DURATION_PHOTO_SEC || "8");
  const mp4 = parseInt(process.env.DURATION_VIDEO_MP4_SEC || "15");
  const webm = parseInt(process.env.DURATION_VIDEO_WEBM_SEC || "12");
  const playlist = items.map(key => {
    const type = key.includes("/photo/") ? "photo" : "video";
    const url = keyToPublicUrl(key);
    const lower = key.toLowerCase();
    const duration = type === "photo" ? photo : (lower.endsWith(".webm") ? webm : mp4);
    return { type, url, duration };
  });
  await s3.send(new PutObjectCommand({ Bucket: S3_BUCKET, Key: "public/playlist.json", Body: Buffer.from(JSON.stringify(playlist, null, 2)), ContentType: "application/json", CacheControl: "public, max-age=60" }));
  await invalidatePlaylist();
}