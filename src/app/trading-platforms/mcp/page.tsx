import Link from "next/link";
import { AlertTriangle, ArrowRight, Check, Plug, ShieldCheck } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";

export const metadata = {
  title: "MCP integration",
  description: "What an MCP connection between a trading platform and an AI assistant actually exposes, and what it cannot do.",
};

/**
 * MCP (Model Context Protocol) integration page.
 *
 * The reference site markets an AI integration. This page explains the concept
 * and states the security reality: an MCP server is a credential holder, and the
 * scopes granted to it are the whole of its power. It does not claim an AI can
 * place profitable trades, and it does not present the integration as available
 * when no MCP endpoint is configured for this deployment.
 */
export default function McpPage() {
  const configured = Boolean((process.env.MCP_SERVER_URL || "").trim());

  return (
    <PublicPage active="Platforms">
      <section className="bg-[#090a0d] text-white">
        <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <Kicker>MCP</Kicker>
          <h1 className="mt-5 max-w-[880px] text-[38px] font-normal leading-[1.04] tracking-[-.04em] sm:text-[52px]">
            Your trading account,<br />
            <span className="text-white/45">connected to an AI assistant.</span>
          </h1>
          <p className="mt-6 max-w-[640px] text-[15px] leading-7 text-white/65">
            MCP is a protocol, not a product. It lets an AI assistant call a defined set of tools — read a quote, list
            positions, submit an order — through a server that holds your credentials. The scopes you grant are the
            entire boundary of what it can do.
          </p>
          <div className={`mt-8 inline-flex items-center gap-2 rounded-[3px] border px-4 py-2.5 text-[11px] font-bold ${configured ? "border-[#1d5c3a] bg-[#0f2f20] text-[#6fe0a4]" : "border-[#5c4a12] bg-[#2b2410] text-[#f0cc63]"}`}>
            {configured ? <Plug className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
            MCP endpoint: {configured ? "configured for this deployment" : "not configured"}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <Kicker>How it works</Kicker>
            <h2 className="mt-4 max-w-[640px] text-[32px] font-normal leading-[1.06] tracking-[-.035em] sm:text-[42px]">
              Three steps, one credential.
            </h2>
            <ol className="mt-8 divide-y divide-[#eef0f1] border-y border-[#eef0f1]">
              {[
                { title: "You enable the server", body: "A signed-in action issues a scoped token. Nothing leaves the account until you do this." },
                { title: "The assistant calls tools", body: "Each call is an ordinary authenticated request: read quotes, read positions, or submit an order." },
                { title: "You revoke at any time", body: "Revoking the token ends access immediately. The audit log records every call the server made." },
              ].map((step, index) => (
                <li key={step.title} className="flex gap-4 py-5">
                  <span className="text-[11px] font-extrabold tabular-nums text-[#e4002e]">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <p className="text-[14px] font-bold">{step.title}</p>
                    <p className="mt-1 text-[12.5px] leading-6 text-[#54595e]">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <aside className="space-y-4">
            <div className="rounded-[5px] border border-[#eef0f1] p-6">
              <ShieldCheck className="h-5 w-5 text-[#e4002e]" />
              <h3 className="mt-3 text-[16px] font-extrabold">Grant the minimum</h3>
              <ul className="mt-3 grid gap-2 text-[12.5px] leading-6">
                {[
                  "Read-only first: prices and positions, no order submission.",
                  "Give a dedicated token, never your account password.",
                  "Set a spend limit before enabling any write scope.",
                  "Review the audit log for calls you did not expect.",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-[#0f9d58]" />{item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-[5px] border border-[#f0dfb5] bg-[#fff9ed] p-6">
              <p className="flex items-center gap-2 text-[12.5px] font-extrabold text-[#8a6d00]"><AlertTriangle className="h-4 w-4" /> An assistant is not an adviser</p>
              <p className="mt-2 text-[12px] leading-6 text-[#7a5a00]">
                An AI that can read your portfolio is still not authorised to advise you. Any order it submits is your
                order: you own the risk, the margin call and the loss.
              </p>
            </div>
            <Link href="/contact/" className="flex h-11 items-center justify-center gap-2 rounded-[3px] border border-[#c4c8cc] text-[11px] font-extrabold uppercase tracking-[.12em] text-[#131315] hover:border-[#131315]">
              Ask about integrations <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </aside>
        </div>
      </section>
    </PublicPage>
  );
}
