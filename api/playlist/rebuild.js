import { s3, listApproved, invalidatePlaylist, keyToPublicUrl } from "../_lib/aws.js";
import { PutObjectCommand } from "@aws-sdk/client-s3";

const S3_BUCKET = process.env.S3_BUCKET;

export default async function handler(req, res) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token || token !== process.env.SHOWYO_INTERNAL_API_KEY) return res.status(401).json({ error: "Unauthorized" });
  try {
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
    res.json({ ok: true, count: playlist.length });
  } catch (e) { console.error(e); res.status(500).json({ error: "Failed to rebuild playlist" }); }
}