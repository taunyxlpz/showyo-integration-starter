import { S3RequestPresigner } from "@aws-sdk/s3-request-presigner";
import { HttpRequest } from "@aws-sdk/protocol-http";
import { Hash } from "@aws-sdk/hash-node";
import { s3, buildIncomingKey } from "./_lib/aws.js";

const S3_BUCKET = process.env.S3_BUCKET;
const AWS_REGION = process.env.AWS_REGION || "us-east-1";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const { filename, contentType, kind } = JSON.parse(req.body || "{}");
    if (!filename || !contentType || !kind) return res.status(400).json({ error: "filename, contentType, kind required" });
    const key = buildIncomingKey(kind, filename);
    const presigner = new S3RequestPresigner({ ...s3.config, sha256: Hash.bind(null, "sha256") });
    const url = new URL(`https://${S3_BUCKET}.s3.${AWS_REGION}.amazonaws.com/${encodeURI(key)}`);
    const signed = await presigner.presign(new HttpRequest({ protocol: "https:", method: "PUT", headers: { host: url.host, "content-type": contentType }, hostname: url.hostname, path: url.pathname }), { expiresIn: 300 });
    res.json({ uploadUrl: signed.href, key });
  } catch (e) { console.error(e); res.status(500).json({ error: "Failed to create upload URL" }); }
}