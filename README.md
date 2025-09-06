# ShowYo Integration Starter (Fresh)

This is a **fresh, minimal** project that wires up:
- Uploads → **S3 presigned PUT** to `incoming/`
- Payments → **Stripe Checkout** (using **Price IDs**)
- Moderation → **AWS Rekognition**
- Publishing → move to `approved/` and rebuild `public/playlist.json`
- Caching → **CloudFront** invalidation for the playlist
- Frontend → simple **Upload** page + **Player** page (reads playlist)

## 1) Configure Environment (Vercel → Project → Settings → Env Vars)

Copy `.env.example` values into Vercel (Production + Preview). Set your **Stripe Price IDs**, **AWS keys**, and **CloudFront** info.

## 2) Stripe Webhook

Create a webhook endpoint in Stripe Dashboard:
- URL: `https://<your-vercel>/api/stripe/webhook`
- Events: `checkout.session.completed`
- Copy the **Signing secret** into `STRIPE_WEBHOOK_SECRET`.

## 3) S3 CORS

Bucket: `bellator-domini-uploads` → Permissions → CORS:
```
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET","HEAD"],
    "AllowedOrigins": ["https://showyo.live"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 300
  },
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["PUT"],
    "AllowedOrigins": ["https://showyo.live"],
    "ExposeHeaders": [],
    "MaxAgeSeconds": 300
  }
]
```

## 4) Deploy

Connect this repo to **Vercel** and deploy. The `api/` folder will be picked up as Serverless Functions automatically.

## 5) Test

- Visit `/` → select a photo/video → **Pay & Submit**
- After Stripe success, webhook runs moderation & playlist rebuild
- Visit `/player` to see the playlist play items.

## Admin Rebuild

`POST /api/playlist/rebuild` with header `Authorization: Bearer <SHOWYO_INTERNAL_API_KEY>` to force a rebuild.