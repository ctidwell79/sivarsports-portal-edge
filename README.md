# sivarsports-portal-edge

Netlify Edge Function that wraps the Sivar Sports Academy parent portal (Google Apps Script) with proper Open Graph metadata so WhatsApp / iMessage / Slack / etc. show a rich preview card when the link is shared.

## What this does

1. Receives a request at `https://portal.sivarsports.com/exec?t=<token>`.
2. Returns a real HTML response with OG meta tags (title, description, image, canonical URL).
3. Triggers a near-instant client-side redirect to the actual Apps Script Web App that handles all the real work (token validation, family data hydration, the wizard UI, save logic).

The edge function does NOT validate tokens. Token state lives in the Apps Script workbook (`Z_PARENT_PORTAL_TOKENS` sheet). Invalid/expired/revoked tokens are handled by Apps Script's existing polite "expired" page.

## Why this exists

Apps Script HtmlService wraps user HTML in two nested iframes (`sandboxFrame` → `userHtmlFrame`). Link-preview scrapers (WhatsApp, iMessage, etc.) only read the outer document, where Apps Script's `addMetaTag()` only accepts `name=` attributes — but the OG protocol requires `property=`. So OG meta tags can't be added to the outer document via Apps Script at all. This edge function provides a non-Apps-Script origin that serves clean OG-tagged HTML before the redirect.

## Architecture

- `netlify/edge-functions/portal.ts` — the edge function. Runs on every request to `/exec`. Builds OG-tagged HTML inline, redirects via meta-refresh + JS fallback.
- `public/og-image.png` — 1200×630 SSA branded preview image.
- `netlify.toml` — Netlify build config. Maps `/exec` to the edge function and redirects bare `/` visits to the marketing site.

## Spec

Full spec lives in the SSA workspace: `SIAMP_MS06b_Phase2_NetlifyEdge_Spec.md`. Read that for architecture rationale, acceptance test plan, rollback procedure, and the runbook that produced this repo.

## Rollback

If anything breaks after cutover:

1. Open the bound SIAMP_Master Apps Script project.
2. Project Settings → Script Properties.
3. Change `PARENT_PORTAL_DEPLOYMENT_URL` back to `https://script.google.com/macros/s/AKfycbxf61NPRldE65XKA-bpLHAt7YUQNgv8TsKsBSdsUWRLk2_OaAx2Zog25dtKpJR_IC7Q/exec`.
4. Save. Existing tokens immediately resume direct Apps Script access. Already-shared portal.sivarsports.com links keep working because the edge function still redirects underneath.

Fully reversible, zero data migration.
