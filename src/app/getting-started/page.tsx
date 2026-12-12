import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";

export const metadata = { title: "How to open an account", description: "The four steps from application to live trading, and what each one needs." };

/**
 * Getting started. Describes the real flow: the same gates the server enforces —
 * registration, verification, funding review, then trading.
 */

const STEPS = [
  {
    n: "01",
    title: "Apply",
    body: "Choose your country of residence and create your login. Nothing is traded and no money moves at this stage.",
    detail: ["Takes a few minutes", "You receive a welcome email immediately", "Country of residence determines available methods"],
    href: "/register/",
    cta: "Open an account",
  },
  {
    n: "02",
    title: "Verify your identity",
    body: "Upload identity and address documents. A compliance reviewer examines them and records a decision against your account.",
    detail: ["Manual review — not automatic", "You are notified when the decision is recorded", "Trading and withdrawals stay locked until approval"],
    href: "/verify/",
    cta: "Verification centre",
  },
  {
    n: "03",
    title: "Fund your account",
    body: "Choose a method for your region. Crypto transfers need the transaction hash you declared; card payments are confirmed by the provider's signed webhook; instant transfers get details issued by an operator.",
    detail: ["Every deposit is verified before it credits", "Your balance does not change on request alone", "Pending deposits are visible in your wallet"],
    href: "/funding/",
    cta: "See payment methods",
  },
  {
    n: "04",
    title: "Trade",
    body: "Once verified and funded, place orders from the trading workspace. An order is only accepted while its market is open and the execution gateway is configured.",
    detail: ["Server-side checks on every order", "Positions appear only on broker-confirmed fills", "Sessions and holidays are enforced"],
    href: "/trading/",
    cta: "Open the workspace",
  },
];

export default function GettingStartedPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#e5e3df] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <Kicker>Getting started</Kicker>
          <h1 className="mt-4 max-w-[820px] text-[36px] font-extrabold leading-[1.05] tracking-[-.04em] sm:text-[46px]">Four steps, and what each one actually needs.</h1>
          <p className="mt-4 max-w-[700px] text-[14px] leading-7 text-[#54585a]">
            These are the same gates the server enforces. Each step below says what you provide, who reviews it and what unlocks when it is done.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-4 md:grid-cols-2">
          {STEPS.map((step) => (
            <article key={step.n} className="flex flex-col rounded-[5px] border border-[#e5e3df] p-6">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-[26px] font-extrabold text-[#e4002e]">{step.n}</span>
                <h2 className="text-[19px] font-extrabold tracking-[-.01em]">{step.title}</h2>
              </div>
              <p className="mt-3 text-[12.5px] leading-6 text-[#54585a]">{step.body}</p>
              <ul className="mt-4 space-y-1.5">
                {step.detail.map((item) => <li key={item} className="text-[11.5px] leading-5 text-[#8a8d8e]">· {item}</li>)}
              </ul>
              <Link href={step.href} className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">
                {step.cta} <ArrowRight className="h-3 w-3" />
              </Link>
            </article>
          ))}
        </div>

        <div className="mt-8 rounded-[5px] border border-[#e5e3df] bg-[#faf9f7] p-6">
          <h2 className="text-[16px] font-extrabold">What you will need</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {[
              ["Identity document", "Passport, national ID or driving licence, photographed clearly and in date."],
              ["Proof of address", "A utility bill or bank statement issued in the last three months, showing your name and address."],
              ["A payment method in your name", "Funding from a third party is not accepted — the account holder must be the payer."],
            ].map(([title, body]) => (
              <div key={title}>
                <p className="text-[12.5px] font-extrabold">{title}</p>
                <p className="mt-1.5 text-[11.5px] leading-5 text-[#54585a]">{body}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="mt-6 text-[11px] leading-6 text-[#8a8d8e]">
          Trading leveraged products carries a high risk of loss. Read the <Link href="/legal/#risk" className="font-bold text-[#e4002e]">risk disclosure</Link> before applying.
        </p>
      </section>
    </PublicPage>
  );
}
