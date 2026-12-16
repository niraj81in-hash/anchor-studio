# Turning on rate limiting in Vercel

The code in this repo already rate-limits `/api/chat` (the website chatbot) and
`/api/generate` (the chess-club-hub content API). Both call Claude, so every
request costs money. **The limits only hold across Vercel's serverless
instances once a shared Redis store is connected.** Until then each instance
keeps its own counter, which on Vercel is close to no limit at all.

This takes about 10 minutes and needs no code changes.

## What the limits are

| Endpoint | Limit | Change it with |
|---|---|---|
| `/api/chat` | 10 messages per minute per visitor (IP) | `RATE_LIMIT_CHAT_PER_MINUTE` |
| `/api/chat` | 1,000 messages per day across **all** visitors (resets at midnight UTC) | `RATE_LIMIT_CHAT_DAILY_GLOBAL` (`0` turns it off) |
| `/api/generate` | 30 requests per minute per caller (IP) | `RATE_LIMIT_GENERATE_PER_MINUTE` |
| any other route that calls `checkRateLimit` | 30 per minute per IP | `RATE_LIMIT_DEFAULT_PER_MINUTE` |

Over the limit, the API returns `429 Too Many Requests` with `Retry-After: 60`,
and the chatbot tells the visitor to wait a minute instead of saying it's down.
The daily cap is the backstop against someone using many IP addresses at once.

You don't need to set any of the `RATE_LIMIT_*` variables; the defaults above
apply when they're missing.

## Step 1: Create a free Upstash Redis store from Vercel

1. Open the [Vercel dashboard](https://vercel.com/dashboard) and select the **anchor-studio** project.
2. Open the **Storage** tab and select **Create Database** (or **Browse Marketplace**).
3. Choose **Upstash** → **Upstash for Redis**, then **Continue**.
4. Pick the **Free** plan. For the region, choose the one closest to where your
   functions run (Vercel's default is Washington, D.C. / `iad1`, so pick a US East region).
5. Name it something like `anchor-studio-ratelimit` and create it.
6. When asked which environments to connect, tick **Production** and **Preview**
   (Development is optional), then **Connect**.

Vercel now adds these environment variables to the project for you:
`KV_REST_API_URL`, `KV_REST_API_TOKEN` (plus a few others the site doesn't use).
The code reads either these or the `UPSTASH_REDIS_REST_URL` /
`UPSTASH_REDIS_REST_TOKEN` names, so you don't need to rename anything.

> Already have an Upstash account? Instead of the steps above, create a Redis
> database in the Upstash console, copy its **REST URL** and **REST token**, and
> add them in Vercel → **Settings → Environment Variables** as
> `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` for Production and Preview.

## Step 2: Check the variables are there

Vercel → anchor-studio → **Settings → Environment Variables**. You should see
`KV_REST_API_URL` and `KV_REST_API_TOKEN` (or the `UPSTASH_…` pair) listed for
Production and Preview. Never copy the token into code or a public place.

## Step 3: Redeploy

Environment variables only take effect on a new deployment. Merging the rate
limiting pull request into `main` redeploys production. If you set the store up
after merging, go to **Deployments**, open the latest production deployment,
and choose **Redeploy**.

## Step 4: Confirm it's working

1. **Logs:** Vercel → **Logs**. Use the chatbot once on the live site. You should
   **not** see the message "Rate limiting is using an in-memory store".
   If you do, the variables aren't reaching the deployment: re-check Step 2
   and redeploy.
2. **Upstash:** in the Upstash console (Vercel → Storage → your database →
   **Open in Upstash**), the **Data Browser** should show keys starting with
   `ratelimit:chat:` after you've used the chatbot.
3. **Over-limit check:** send 11 chat messages within a minute. The 11th should
   reply "You're sending messages faster than I can keep up…".

## Optional extra layers (recommended)

- **Anthropic spend limit.** In the Anthropic Console, set a monthly spend limit
  on the account or workspace that holds the site's API key. It's the last line
  of defence if anything else fails.
- **Vercel Firewall rate-limit rule.** Available on every plan (Hobby allows one
  rule). It blocks floods before they even start a function:
  1. Vercel → anchor-studio → **Firewall** → **Configure** → **+ New Rule**.
  2. Name: `API flood guard`. If **Request Path** **Starts with** `/api/`.
  3. Then: **Rate Limit**, Fixed Window, **60s**, **60** requests, key **IP**,
     action **Too Many Requests (429)**.
  4. Save, then **Review Changes** → **Publish**.
  Tip: start with the **Log** action for a day to check real visitors don't hit
  it, then switch to 429. Keep this limit looser than the app limits above so
  the app's friendlier message shows first. If a Stripe webhook route is added
  later (`/api/webhooks/...`), exclude it from this rule so Stripe's retries
  are never blocked.

## How it behaves if Upstash is down

The limiter **fails open**: if Upstash errors or takes longer than 1.5 seconds,
the request falls back to the per-instance limiter and the error is logged, so
the chatbot keeps working. The Anthropic spend limit above covers that window.
