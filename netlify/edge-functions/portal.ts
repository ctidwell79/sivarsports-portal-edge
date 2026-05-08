// portal.ts — Netlify Edge Function
// Wraps Apps Script parent portal with OG metadata for rich link previews
// in WhatsApp, iMessage, Slack, etc. Redirects humans to the Apps Script URL.
//
// Spec: SIAMP_MS06b_Phase2_NetlifyEdge_Spec.md

import type { Context } from "https://edge.netlify.com";

const APPS_SCRIPT_BASE =
  "https://script.google.com/macros/s/AKfycbxf61NPRldE65XKA-bpLHAt7YUQNgv8TsKsBSdsUWRLk2_OaAx2Zog25dtKpJR_IC7Q/exec";

const OG = {
  es: {
    title: "Portal de Padres — Sivar Sports Academy",
    description: "Actualiza la información de tu atleta en Sivar Sports Academy.",
    loadingText: "Cargando portal de padres…",
  },
  en: {
    title: "Parent Portal — Sivar Sports Academy",
    description: "Update your athlete's information at Sivar Sports Academy.",
    loadingText: "Loading parent portal…",
  },
} as const;

export default async (request: Request, _context: Context) => {
  const url = new URL(request.url);
  const langParam = url.searchParams.get("lang");
  const lang: "es" | "en" = langParam === "en" ? "en" : "es";
  const og = OG[lang];

  // Build the downstream Apps Script URL, preserving all query params.
  const downstream = new URL(APPS_SCRIPT_BASE);
  for (const [k, v] of url.searchParams.entries()) {
    downstream.searchParams.set(k, v);
  }
  const downstreamUrl = downstream.toString();

  // Canonical URL = this edge URL (preserves token in shared previews).
  const canonical = url.toString();

  // Image URL = same-origin static asset.
  const imageUrl = `${url.origin}/og-image.png`;

  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(og.title)}</title>
<meta name="description" content="${escapeHtml(og.description)}">

<!-- Open Graph -->
<meta property="og:type" content="website">
<meta property="og:title" content="${escapeHtml(og.title)}">
<meta property="og:description" content="${escapeHtml(og.description)}">
<meta property="og:image" content="${escapeHtml(imageUrl)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Sivar Sports Academy">
<meta property="og:url" content="${escapeHtml(canonical)}">
<meta property="og:site_name" content="Sivar Sports Academy">
<meta property="og:locale" content="${lang === "en" ? "en_US" : "es_SV"}">

<!-- Twitter / iMessage -->
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(og.title)}">
<meta name="twitter:description" content="${escapeHtml(og.description)}">
<meta name="twitter:image" content="${escapeHtml(imageUrl)}">

<!-- Redirect to Apps Script -->
<meta http-equiv="refresh" content="1;url=${escapeHtml(downstreamUrl)}">
<link rel="canonical" href="${escapeHtml(canonical)}">

<!-- Preload OG image so the splash logo shows up before the redirect fires -->
<link rel="preload" as="image" href="/og-image.png" fetchpriority="high">

<style>
  html, body {
    margin: 0;
    padding: 0;
    height: 100%;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    background: #1E2D58;
    color: white;
  }
  .splash {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 100vh;
    gap: 28px;
    padding: 24px;
    box-sizing: border-box;
    text-align: center;
  }
  .splash img {
    width: min(88vw, 540px);
    height: auto;
    max-width: 100%;
    border-radius: 20px;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.28);
    display: block;
  }
  .splash p {
    margin: 0;
    font-size: clamp(14px, 3.5vw, 16px);
    opacity: 0.75;
    letter-spacing: 0.01em;
  }
</style>
</head>
<body>
  <div class="splash">
    <img src="/og-image.png" alt="${escapeHtml(og.title)}" onerror="this.style.display='none'">
    <p>${escapeHtml(og.loadingText)}</p>
  </div>
  <script>
    // Smart redirect: wait for the splash logo to load (so mobile users see
    // the brand) but cap the wait so slow connections don't stall.
    (function() {
      var dest = ${JSON.stringify(downstreamUrl)};
      var redirected = false;
      function go() {
        if (redirected) return;
        redirected = true;
        window.location.replace(dest);
      }
      var img = document.querySelector('.splash img');
      if (img && !img.complete) {
        img.addEventListener('load', go);
        img.addEventListener('error', go);
      } else {
        // Image already cached/loaded — short delay so splash isn't a flash.
        setTimeout(go, 120);
      }
      // Safety timeout so we never stall if the image never resolves.
      setTimeout(go, 800);
    })();
  </script>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      // Don't cache HTML at the edge — we want fresh previews if OG values change.
      // Static assets (og-image.png, favicon.ico) are cached separately by Netlify.
      "cache-control": "public, max-age=0, must-revalidate",
    },
  });
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
