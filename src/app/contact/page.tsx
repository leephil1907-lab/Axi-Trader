import Link from "next/link";
import { BookOpen, Mail, MessageSquare } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { whatsappConfigured, supportEmail } from "@/lib/alerts";

export const metadata = { title: "Contact Axi Trader", description: "How to reach the team about your account, funding, verification or trading." };

export default function ContactPage() {
  const wa = whatsappConfigured();
  const email = supportEmail();

  const routes = [
    { icon: BookOpen, title: "Help centre", body: "Answers on accounts, funding, verification and platforms.", href: "/helpcenter/", cta: "Browse articles", external: false },
    ...(email ? [{ icon: Mail, title: "Email support", body: `Write to ${email} from your registered address so the request is matched to your account record.`, href: `mailto:${email}`, cta: "Email support", external: true }] : []),
    ...(wa ? [{ icon: WhatsAppIcon, title: "WhatsApp", body: "Message the support desk on WhatsApp. The number opens in the app and is never printed on this page.", href: "/api/support/whatsapp/", cta: "Open WhatsApp", external: true }] : []),
    { icon: MessageSquare, title: "Assistant", body: "The in-app assistant answers platform questions when an assistant provider is configured. It never quotes fees, licence numbers or timelines it cannot verify.", href: "/helpcenter/", cta: "Open assistant", external: false },
  ];

  return (
    <PublicPage>
      <section className="border-b border-[#e5e3df] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <Kicker>Contact</Kicker>
          <h1 className="mt-4 text-[36px] font-extrabold leading-[1.05] tracking-[-.04em] sm:text-[46px]">Talk to a human about your account.</h1>
          <p className="mt-4 max-w-[680px] text-[14px] leading-7 text-[#54585a]">
            Use the routes below and you will be pointed to the right place. Response times depend on support staffing and are not guaranteed.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {routes.map(({ icon: Icon, title, body, href, cta, external }) => (
            <article key={title} className="flex flex-col rounded-[5px] border border-[#e5e3df] p-6">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-[#e4002e]/10 text-[#e4002e]"><Icon className="h-5 w-5" /></span>
              <h2 className="mt-4 text-[17px] font-extrabold">{title}</h2>
              <p className="mt-2 flex-1 text-[12px] leading-6 text-[#54585a]">{body}</p>
              {external
                ? <a href={href} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex text-[11px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">{cta}</a>
                : <Link href={href} className="mt-4 inline-flex text-[11px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">{cta}</Link>}
            </article>
          ))}
        </div>

        <div className="mt-8 rounded-[5px] border border-[#e5e3df] bg-[#faf9f7] p-6">
          <h2 className="text-[16px] font-extrabold">Account-specific requests</h2>
          <p className="mt-2 max-w-[720px] text-[12px] leading-6 text-[#54585a]">
            For verification decisions, funding reviews or account restrictions, sign in and raise it from the relevant section of your workspace so it is attached to your account record: <Link href="/verify/" className="font-bold text-[#e4002e] hover:underline">verification</Link>, <Link href="/deposit/" className="font-bold text-[#e4002e] hover:underline">deposits</Link>, <Link href="/withdraw/" className="font-bold text-[#e4002e] hover:underline">withdrawals</Link>.
          </p>
        </div>
      </section>
    </PublicPage>
  );
}
