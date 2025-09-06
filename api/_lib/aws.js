import { S3Client, CopyObjectCommand, DeleteObjectCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { CloudFrontClient, CreateInvalidationCommand } from "@aws-sdk/client-cloudfront";
import { RekognitionClient, DetectModerationLabelsCommand } from "@aws-sdk/client-rekognition";
import { fromEnv } from "@aws-sdk/credential-providers";
import crypto from "crypto";

const REGION = process.env.AWS_REGION || "us-east-1";
export const s3 = new S3Client({ region: REGION, credentials: fromEnv() });
export const cf = new CloudFrontClient({ region: REGION, credentials: fromEnv() });
export const rekognition = new RekognitionClient({ region: REGION, credentials: fromEnv() });

const S3_BUCKET = process.env.S3_BUCKET;
const CF_DISTRIBUTION_ID = process.env.CF_DISTRIBUTION_ID;

export function buildIncomingKey(kind, name="upload.bin") {
  const safe = name.replace(/[^a-z0-9_\-.]/gi, "_").toLowerCase();
  const ext = safe.includes(".") ? "." + safe.split(".").pop() : "";
  const base = safe.replace(/\.[^.]+$/, "");
  const id = crypto.randomBytes(4).toString("hex");
  return `incoming/${kind}/${base}-${Date.now()}-${id}${ext}`;
}

export async function moveObject({ sourceKey, destKey }) {
  await s3.send(new CopyObjectCommand({ Bucket: S3_BUCKET, CopySource: `/${S3_BUCKET}/${encodeURI(sourceKey)}`, Key: destKey }));
  await s3.send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: sourceKey }));
}

export async function listApproved() {
  const prefixes = ["approved/photo/", "approved/video/"];
  const items = [];
  for (const Prefix of prefixes) {
    let token;
    do {
      const r = await s3.send(new ListObjectsV2Command({ Bucket: S3_BUCKET, Prefix, ContinuationToken: token }));
      (r.Contents || []).forEach(o => o.Key && !o.Key.endsWith("/") && items.push(o.Key));
      token = r.IsTruncated ? r.NextContinuationToken : undefined;
    } while (token);
  }
  return items;
}

export async function invalidatePlaylist() {
  if (!CF_DISTRIBUTION_ID) return;
  await cf.send(new CreateInvalidationCommand({
    DistributionId: CF_DISTRIBUTION_ID,
    InvalidationBatch: { CallerReference: String(Date.now()), Paths: { Quantity: 1, Items: ["/public/playlist.json"] } }
  }));
}

export async function moderateS3Object({ bucket = S3_BUCKET, key }) {
  const res = await rekognition.send(new DetectModerationLabelsCommand({ Image: { S3Object: { Bucket: bucket, Name: key } }, MinConfidence: 88 }));
  const labels = (res.ModerationLabels || []).map(l => l.Name);
  const BLOCK = ["Explicit Nudity","Nudity","Sexual Activity","Sexual Situations","Suggestive","Violence","Visually Disturbing","Hate Symbols","Hate","Weapons","Drugs","Alcohol","Tobacco","Self-Harm"];
  const blocked = labels.find(n => BLOCK.includes(n));
  return { allowed: !blocked, labels };
}

export function keyToPublicUrl(key) {
  const base = process.env.CF_PUBLIC_BASE || "";
  return base ? `${base.replace(/\/+$/,"")}/${encodeURI(key)}` : null;
}