import Link from "next/link";
import { ArrowLeft, Check, Monitor, ShieldAlert } from "lucide-react";
import { PublicPage } from "@/components/SiteChrome";
import { executionConfigured } from "@/lib/broker";

export const dynamic = "force-dynamic";

export default function MT5WebTrader() {
  const configured = executionConfigured();
  const label = "MT5";

  return (
    <PublicPage>
      <section className="mx-auto max-w-[900px] px-4 py-16 sm:px-6 lg:px-8">
        <Link href="/platforms/" className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.12em] text-[#54585a] hover:text-[#e4002e]">
          <ArrowLeft className="h-3.5 w-3.5" /> All platforms
        </Link>

        <div className="mt-7 rounded-[5px] border border-[#e5e3df] bg-white p-8">
          <span className="grid h-12 w-12 place-items-center rounded-[4px] bg-[#f0ede7]"><Monitor className="h-6 w-6" /></span>
          <h1 className="mt-5 text-[30px] font-extrabold tracking-[-.03em]">MetaTrader 5 WebTrader</h1>

          <div className={`mt-5 inline-flex items-center gap-2 rounded-[3px] border px-4 py-2.5 text-[11px] font-bold ${configured ? "border-[#cde7d4] bg-[#eef7f0] text-[#0f7a44]" : "border-[#f0dfb5] bg-[#fff9ed] text-[#8a6d00]"}`}>
            {configured ? <Check className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
            Execution gateway: {configured ? "configured" : "not configured"}
          </div>

          <p className="mt-5 max-w-[640px] text-[13px] leading-7 text-[#54585a]">
            {configured
              ? "An execution gateway is configured for this deployment. Terminal connectivity is provided by your broker-issued account; sign in to your workspace to retrieve your account details."
              : "This deployment has no broker execution gateway, so no MetaTrader session can be opened here. Rather than show a terminal that cannot place an order, this page reports the actual configuration state."}
          </p>

          <h2 className="mt-7 text-[15px] font-extrabold">What is required to enable it</h2>
          <ul className="mt-3 grid gap-2.5">
            {[
              "BROKER_EXECUTION_URL, BROKER_API_KEY and BROKER_API_SECRET configured server-side",
              "A broker-issued MetaTrader account, server and password held by the client",
              "Identity verification approved for the account",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-[12px] leading-6 text-[#26282a]">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e4002e]" />{item}
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/dashboard/" className="rounded-[3px] bg-[#17191a] px-5 py-3 text-[11px] font-extrabold uppercase tracking-[.12em] text-white">Go to workspace</Link>
            <Link href="/helpcenter/" className="rounded-[3px] border border-[#d8d5cf] px-5 py-3 text-[11px] font-extrabold uppercase tracking-[.12em]">Platform help</Link>
          </div>
        </div>
      </section>
    </PublicPage>
  );
}
