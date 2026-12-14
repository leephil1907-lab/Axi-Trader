import Link from "next/link";
import { ArrowRight } from "lucide-react";

/**
 * Legacy /help/ URL.
 *
 * The support content lives at /helpcenter/. This route used to redirect with a
 * client-side `window.location` hop, which meant the server sent an empty page
 * and anyone without JavaScript (or a crawler) saw nothing. It now forwards on
 * the server and still offers a real link.
 */
export default function HelpPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-white px-6 text-[#131315]">
      <meta httpEquiv="refresh" content="0;url=/helpcenter/" />
      <div className="max-w-md text-center">
        <p className="text-[11px] font-extrabold uppercase tracking-[.22em] text-[#e4002e]">Support</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-[-.03em]">The help centre has moved.</h1>
        <p className="mt-3 text-sm leading-6 text-[#54595e]">
          Articles, funding guides and contact options now live in one place.
        </p>
        <Link href="/helpcenter/" className="mt-6 inline-flex items-center gap-2 rounded-[4px] bg-[#e4002e] px-5 py-3 text-sm font-bold text-white hover:bg-[#c4002a]">
          Go to the help centre <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </main>
  );
}
