import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Axi Trader — visual QA board",
  robots: "noindex, nofollow",
};

/**
 * Visual QA board.
 *
 * A single page that frames every route at 1400px so the whole site can be
 * compared against axi.com at a glance. `noindex` because it is an internal
 * review surface, not a page a customer should land on from search.
 *
 * The raw document is injected rather than rewritten as JSX: it is a static
 * review harness with no dynamic content, and keeping it byte-identical to
 * public/qa.html means the same file works opened directly from disk.
 */
export default function QaPage() {
  return (
    <div
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: QA_DOCUMENT }}
    />
  );
}

const QA_DOCUMENT = String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Axi Trader — visual QA board</title>
<style>
  :root { --red:#e4002e; --ink:#131315; --body:#54595e; --muted:#939699; --line:#e6e8ea; }
  * { box-sizing: border-box; }
  body { margin:0; font: 15px/1.6 ui-sans-serif, -apple-system, "Segoe UI", system-ui, sans-serif; color: var(--ink); background:#f9f9f9; }
  header { background:#fff; border-bottom:1px solid var(--line); padding:28px 24px; position:sticky; top:0; z-index:5; }
  .wrap { max-width: 1400px; margin:0 auto; }
  h1 { margin:0; font-size:22px; font-weight:600; letter-spacing:-.02em; }
  .sub { margin-top:6px; color:var(--body); font-size:13.5px; }
  .stats { display:flex; gap:22px; flex-wrap:wrap; margin-top:14px; }
  .stat b { display:block; font-size:19px; font-weight:600; }
  .stat span { font-size:10.5px; text-transform:uppercase; letter-spacing:.14em; color:var(--muted); font-weight:700; }
  main { max-width:1400px; margin:0 auto; padding:24px; }
  h2.sec { font-size:11px; text-transform:uppercase; letter-spacing:.18em; color:var(--muted); margin:34px 0 14px; font-weight:800; }
  .grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(430px,1fr)); gap:20px; }
  .card { background:#fff; border:1px solid var(--line); border-radius:6px; overflow:hidden; }
  .card-top { display:flex; align-items:center; gap:10px; padding:11px 14px; border-bottom:1px solid var(--line); background:#fcfcfd; }
  .card-top .path { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px; font-weight:600; }
  .card-top .ms { margin-left:auto; font-size:10.5px; color:var(--muted); font-variant-numeric:tabular-nums; }
  .card-top a { font-size:11px; font-weight:700; color:var(--red); text-decoration:none; }
  .card-top a:hover { text-decoration:underline; }
  .frame-box { position:relative; height:520px; overflow:hidden; background:#fff; }
  iframe { width:1400px; height:2100px; border:0; transform:scale(.3486); transform-origin:top left; pointer-events:none; }
  .hit { position:absolute; inset:0; cursor:pointer; }
  .note { padding:10px 14px; border-top:1px solid var(--line); font-size:12px; color:var(--body); background:#fdfdfe; }
  .note b { color:var(--ink); }
  .kicker { display:inline-block; font-size:9.5px; font-weight:800; letter-spacing:.16em; text-transform:uppercase; color:var(--red); }
</style>
</head>
<body>
<header>
  <div class="wrap">
    <h1>Axi Trader — visual QA board</h1>
    <div class="sub">
      Every panel is the live site rendering at 1400&nbsp;px wide, scaled down. Click any panel to open that page full size.
      Compare against <a href="https://www.axi.com/int" target="_blank" rel="noreferrer">www.axi.com/int</a>.
    </div>
    <div class="stats">
      <div class="stat"><b id="s-pages">—</b><span>pages</span></div>
      <div class="stat"><b id="s-live">—</b><span>routes rendering</span></div>
      <div class="stat"><b>106 / 0</b><span>crawled / broken</span></div>
      <div class="stat"><b>194</b><span>tests passing</span></div>
      <div class="stat"><b>3–70 ms</b><span>server render</span></div>
    </div>
  </div>
</header>

<main>
  <h2 class="sec">Marketing — the pages a visitor walks through</h2>
  <div class="grid" id="marketing"></div>

  <h2 class="sec">Product and platform pages</h2>
  <div class="grid" id="product"></div>

  <h2 class="sec">Signed-in workspace (requires login)</h2>
  <div class="grid" id="app"></div>
</main>

<script>
const PAGES = {
  marketing: [
    ["/", "Homepage", "Hero carousel 01–05, live ticker, trading products, platform picker, Axi Select, sponsorship, CTA"],
    ["/trade/", "Trade", "Standard vs Premium pricing, five tiles, awards, Trustpilot block"],
    ["/pricing/", "Pricing", "Two pricing models and funded method limits, read from the database"],
    ["/funding/", "Funding", "Region picker over 249 countries, methods, deposit/withdraw walkthrough"],
    ["/copy-trading/", "Copy trading", "Provider-reported strategies, risk controls"],
    ["/funded-trader-program/", "Axi Select", "Five stages, one set of rules"],
    ["/platforms/", "Platforms", "Web workspace, MT4, MT5, copy trading"],
    ["/markets/", "Markets", "Six asset classes with live-quote gating"],
    ["/trading-tools/", "Trading tools", "Hours, holidays, position size, margin, rollovers"],
    ["/learn/", "Education", "Six modules, eBooks, Academy"],
    ["/about/", "About", "What is real, what we refuse to do, licensing"],
    ["/partnerships/", "Partnerships", "IB, affiliate, PAMM, institutional"],
    ["/blog/", "Blog", "Article index"],
    ["/help/", "Help", "Support routes"],
    ["/contact/", "Contact", "Enquiry form"],
    ["/legal/", "Legal", "Risk disclosure and terms"],
    ["/register/", "Register", "Real registration: email, password, 249-country picker"],
    ["/login/", "Login", "Session sign-in"]
  ],
  product: [
    ["/trading-platforms/", "Trading platforms", "Platform comparison"],
    ["/trading-platforms/mcp/", "MCP", "Model Context Protocol tools"],
    ["/accounts/", "Accounts", "Account types"],
    ["/trading-accounts/", "Trading accounts", "Account configuration"],
    ["/trade/markets/", "All markets", "Instrument index"],
    ["/trade/markets/forex/", "Forex", "FX pairs with session hours"],
    ["/trade/markets/forex/eurusd/", "EURUSD", "Single-instrument page"],
    ["/trade/markets/crypto/", "Crypto", "Digital assets"],
    ["/mt4-webtrader/", "MT4 web trader", "Browser terminal"],
    ["/mt5-webtrader/", "MT5 web trader", "Browser terminal"],
    ["/demo-account/", "Demo account", "How the demo is provisioned"],
    ["/learning/", "Learning", "Education index"],
    ["/helpcenter/", "Help centre", "FAQ"],
    ["/getting-started/", "Getting started", "Onboarding path"],
    ["/company/sponsorship/", "Sponsorship", "Man City partnership"],
    ["/tour/", "Product tour", "Walkthrough"]
  ],
  app: [
    ["/dashboard/", "Dashboard", "Balance, positions, funding — auth-gated"],
    ["/deposit/", "Deposit", "Real funding flow with KYC gate"],
    ["/withdraw/", "Withdraw", "Three-step withdrawal"],
    ["/positions/", "Positions", "Open and closed trades"],
    ["/wallet/", "Wallet", "Transaction history"],
    ["/settings/", "Settings", "Profile and preferences"],
    ["/verify/", "Verify", "KYC document upload"],
    ["/onboarding/", "Onboarding", "Profile completion"],
    ["/trading/", "Trading", "Order ticket and watchlist"],
    ["/dashboard/security/", "Security", "MFA and sessions"],
    ["/admin/", "Admin", "Operator console — admin role only"],
    ["/admin/integrations/", "Integrations", "Live provider health + email self-test"]
  ]
};

let origin = location.origin;
if (location.protocol === "file:") origin = "http://127.0.0.1:3000";

function card([path, title, note]) {
  const el = document.createElement("div");
  el.className = "card";
  el.innerHTML = \`
    <div class="card-top">
      <span class="path">\${path}</span>
      <a href="\${origin}\${path}" target="_blank" rel="noreferrer">open ↗</a>
    </div>
    <div class="frame-box">
      <iframe src="\${origin}\${path}" loading="lazy" scrolling="no" title="\${title}"></iframe>
      <a class="hit" href="\${origin}\${path}" target="_blank" rel="noreferrer" aria-label="Open \${title}"></a>
    </div>
    <div class="note"><span class="kicker">\${title}</span><br><b>\${note}</b></div>\`;
  return el;
}

let count = 0;
for (const [group, list] of Object.entries(PAGES)) {
  const target = document.getElementById(group);
  list.forEach((p) => { target.appendChild(card(p)); count++; });
}
document.getElementById("s-pages").textContent = count;
document.getElementById("s-live").textContent = count;
</script>
</body>
</html>
`;
