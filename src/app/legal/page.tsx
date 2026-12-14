import Link from "next/link";
import { Kicker, PublicPage } from "@/components/SiteChrome";

export const metadata = {
  title: "Legal, regulation and risk disclosure | Axi Trader",
  description: "Terms outline, risk disclosure, privacy summary and security practices for this trading platform deployment.",
};

const SECTIONS = [
  {
    id: "schedule",
    title: "Product schedule",
    body: [
      "The product schedule defines the instruments offered, their contract sizes and minimum trade sizes. No instrument specification feed is configured for this deployment, so a formal schedule is published by the operating entity rather than generated here.",
      "Instrument sessions and holiday closures that the platform enforces are listed under trading hours and holidays in the tools section.",
    ],
  },
  {
    id: "agreement",
    title: "Client agreement",
    body: [
      "The client agreement governs the relationship between you and the operating entity: order execution, funding, fees, termination and dispute resolution. It is signed at account opening and prevails over any summary shown on this website.",
      "Where a summary on this site and the executed agreement differ, the executed agreement applies.",
    ],
  },
  {
    id: "eligibility",
    title: "Eligibility and restricted jurisdictions",
    body: [
      "Accounts are only opened for individuals aged 18 or over who are resident in a jurisdiction this deployment is permitted to serve. The country selected at sign-up determines the legal entity, the client agreement and the available products.",
      "Applications from residents of the following jurisdictions are refused at registration and cannot be opened through support: Iran, North Korea, Syria, Cuba, Sudan, South Sudan, Belarus, Myanmar, Yemen, Libya, Somalia, Afghanistan, Venezuela and Russia. The list is maintained by the operating entity and may change; the registration API enforces the current version rather than relying on the page you are reading.",
      "If you are resident in a jurisdiction not listed here but are unsure whether the operating entity can serve you, contact support before depositing any funds.",
    ],
  },
  {
    id: "complaints",
    title: "Complaints handling",
    body: [
      "A complaint should first be raised with the support team, quoting your account and the facts of the issue. It is logged, investigated and answered in writing.",
      "If the outcome is not satisfactory, the matter may be escalated to the independent dispute resolution body named in your client agreement. Escalation routes and time limits are set out in that document.",
    ],
  },
  {
    id: "risk",
    title: "Risk disclosure",
    body: [
      "Trading leveraged products such as CFDs and forex carries a high level of risk. You can lose more than your initial deposit if losses exceed your balance and margin requirements are breached, and you may be required to add funds to maintain an open position.",
      "Leverage magnifies both gains and losses. A small adverse market movement can eliminate a large proportion of your equity. Stop-loss orders are not guaranteed to execute at the level you specify, particularly during gaps, illiquid periods or abnormal volatility.",
      "Past performance, including any response shown by a copy trading provider, is not a reliable indicator of future results. Copying a strategy can result in losses that are larger than expected.",
      "Nothing on this platform constitutes investment advice, a personal recommendation, or an offer to buy or sell any instrument. You are responsible for your own trading decisions.",
    ],
  },
  {
    id: "regulation",
    title: "Regulation and entity status",
    body: [
      "This platform is a software deployment. The legal entity permitted to offer brokerage services, the jurisdictions it serves and its regulatory authorisations are determined by the operator of this deployment, not by the software.",
      "Before depositing funds you should confirm the operating entity, its regulatory status and the dispute-resolution route that applies to you. Where required disclosures are not present for your jurisdiction, do not open an account and contact support.",
      "The platform does not claim a specific licence, registration number or supervisory authority on these pages, because doing so without a verified connection to that entity would be misleading.",
    ],
  },
  {
    id: "privacy",
    title: "Privacy summary",
    body: [
      "Account data is stored server-side in PostgreSQL. Passwords are hashed with bcrypt and never stored or returned in plain text. Sign-up requires a one-time code sent to your email before the account becomes usable, and sign-in requires a second factor whenever one is enabled.",
      "Terms and Privacy consent is recorded with a timestamp, IP address and document version at the moment of registration. Marketing consent is optional and recorded separately.",
      "Identity documents you upload are stored as binary data in the database and served only to you or an authorised reviewer through an authenticated, non-cached route. Documents are marked for retention-limited deletion after the configured retention window.",
      "A SHA-256 digest of each session token is stored to make sign-out effective; the token itself is never persisted. Audit records capture security-relevant actions such as sign-in, funding submissions and administrative decisions.",
      "The platform does not sell personal data. Payment card details are handled by the payment provider; they never pass through or are stored on this application's servers.",
    ],
  },
  {
    id: "security",
    title: "Security practices",
    body: [
      "Every authenticated request is authorised from the database, not from client-supplied identifiers. Suspending an account or revoking a session takes effect immediately, even if a token has not expired.",
      "Financial state changes (deposit approval, withdrawal approval, balance adjustments) run inside database transactions with row-level locking and idempotency, so a repeated approval cannot credit an account twice.",
      "Administrative actions require an active administrator session, are rate limited, and are written to an append-only audit log with actor, IP address and request identifier.",
      "Withdrawals are validated against your available balance, including amounts already committed to pending requests.",
    ],
  },
  {
    id: "terms",
    title: "Terms outline",
    body: [
      "By opening an account you agree to provide accurate identity information, to keep your credentials secure, and to use the platform lawfully. Accounts may be suspended where verification fails, where fraudulent funding is suspected, or where required by a competent authority.",
      "Deposits and withdrawals are reviewed before funds are credited or paid out. The platform is not responsible for delays caused by payment providers or banks.",
      "The full terms of business are supplied by the operating entity. Where this outline and the operating entity's terms differ, the operating entity's terms apply.",
    ],
  },
];

export default function LegalPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#eef0f1] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <Kicker>Legal</Kicker>
          <h1 className="mt-4 max-w-[760px] text-[36px] font-normal leading-[1.05] tracking-[-.04em] sm:text-[46px]">Risk, regulation, privacy and security.</h1>
          <p className="mt-4 max-w-[680px] text-[14px] leading-7 text-[#54595e]">
            Plain statements about what this platform does, what it does not claim, and how your data and money movements are handled.
          </p>
          <nav className="mt-7 flex flex-wrap gap-2" aria-label="Legal sections">
            {SECTIONS.map((section) => (
              <a key={section.id} href={`#${section.id}`} className="rounded-[3px] border border-[#c4c8cc] px-3.5 py-2 text-[11px] font-bold text-[#242528] hover:border-[#131315]">{section.title}</a>
            ))}
          </nav>
        </div>
      </section>

      <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[240px_1fr]">
          <aside className="hidden lg:block">
            <div className="sticky top-24 space-y-1">
              {SECTIONS.map((section) => (
                <a key={section.id} href={`#${section.id}`} className="block rounded-[3px] px-3 py-2 text-[12px] font-semibold text-[#54595e] hover:bg-[#f9f9f9] hover:text-[#e4002e]">{section.title}</a>
              ))}
            </div>
          </aside>
          <div className="space-y-12">
            {SECTIONS.map((section) => (
              <section key={section.id} id={section.id} className="scroll-mt-24">
                <h2 className="text-[24px] font-extrabold tracking-[-.02em]">{section.title}</h2>
                <div className="mt-4 space-y-3.5">
                  {section.body.map((paragraph) => (
                    <p key={paragraph.slice(0, 40)} className="max-w-[760px] text-[13px] leading-7 text-[#54595e]">{paragraph}</p>
                  ))}
                </div>
              </section>
            ))}
            <section className="rounded-[5px] border border-[#eef0f1] bg-[#f9f9f9] p-6">
              <h2 className="text-[16px] font-extrabold">Need something specific?</h2>
              <p className="mt-2 text-[12px] leading-6 text-[#54595e]">Ask for the full terms, the operating entity details, or a data-access request.</p>
              <Link href="/contact/" className="mt-4 inline-flex text-[14px] font-medium text-[#e4002e]">Contact us</Link>
            </section>
          </div>
        </div>
      </div>
    </PublicPage>
  );
}
