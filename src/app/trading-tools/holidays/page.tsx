import { AlertTriangle } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";
import { assetClassOf, marketStatus, scheduleFor, type AssetClass } from "@/lib/market-sessions";

export const metadata = { title: "Trading hours and holidays", description: "Weekly session windows, holiday handling and daylight-saving behaviour for Axi Trader instruments." };

/**
 * Both tables come from the same module the order gate uses, so what a client
 * reads here is exactly what decides whether an order is accepted. Where the
 * holiday list has no entries for a period, the page says so.
 */

const SAMPLE_SYMBOLS: Record<AssetClass, string> = {
  forex: "EURUSD",
  metals: "XAUUSD",
  energy: "USOIL",
  indices: "US500",
  shares: "AAPL",
  crypto: "BTCUSD",
};

const CLASS_LABELS: Array<[AssetClass, string]> = [
  ["forex", "Forex"],
  ["metals", "Metals"],
  ["energy", "Energy"],
  ["indices", "Indices"],
  ["shares", "Shares"],
  ["crypto", "Crypto"],
];

/** The holiday dates the module knows, read through its own reporting. */
function knownHolidays(): Array<{ date: string; label: string }> {
  const found: Array<{ date: string; label: string }> = [];
  const start = new Date("2026-12-01T00:00:00Z");
  for (let i = 0; i < 420; i += 1) {
    const day = new Date(start.getTime() + i * 86_400_000);
    const iso = day.toISOString().slice(0, 10);
    const status = marketStatus("EURUSD", new Date(`${iso}T21:30:00Z`));
    if (!status.open && /holiday/i.test(status.reason)) {
      found.push({ date: iso, label: status.reason });
    }
  }
  return found;
}

export default function HolidaysPage() {
  const now = new Date();
  const rows = CLASS_LABELS.map(([assetClass, label]) => {
    const schedule = scheduleFor(SAMPLE_SYMBOLS[assetClass]);
    const status = marketStatus(SAMPLE_SYMBOLS[assetClass], now);
    return { assetClass, label, schedule, status, sample: SAMPLE_SYMBOLS[assetClass], resolved: assetClassOf(SAMPLE_SYMBOLS[assetClass]) };
  });
  const holidays = knownHolidays();

  return (
    <PublicPage>
      <section className="border-b border-[#e5e3df] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <Kicker>Trading tools</Kicker>
          <h1 className="mt-4 text-[36px] font-extrabold leading-[1.05] tracking-[-.04em] sm:text-[46px]">Trading hours and holidays.</h1>
          <p className="mt-4 max-w-[700px] text-[14px] leading-7 text-[#54585a]">
            These are the same schedules the order gate reads. Times are quoted in the exchange's own timezone, which means a session shown as 17:00 New York moves by an hour on the clock when the United States changes to or from daylight saving.
          </p>
        </div>
      </section>

      <section id="sessions" className="mx-auto max-w-[1320px] scroll-mt-24 px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-[24px] font-extrabold tracking-[-.02em]">Weekly sessions</h2>
        <p className="mt-2 max-w-[680px] text-[13px] leading-6 text-[#54585a]">Status is evaluated when this page is requested.</p>
        <div className="mt-6 overflow-x-auto rounded-[5px] border border-[#e5e3df]">
          <table className="w-full min-w-[720px] text-left">
            <thead>
              <tr className="bg-[#faf9f7] text-[10px] font-extrabold uppercase tracking-[.14em] text-[#54585a]">
                <th className="px-5 py-3.5">Asset class</th>
                <th className="px-5 py-3.5">Example</th>
                <th className="px-5 py-3.5">Session</th>
                <th className="px-5 py-3.5">Timezone</th>
                <th className="px-5 py-3.5">Now</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.assetClass} className="border-t border-[#eeeae4]">
                  <td className="px-5 py-3.5 text-[12.5px] font-extrabold">{row.label}</td>
                  <td className="px-5 py-3.5 font-mono text-[12px]">{row.sample}</td>
                  <td className="px-5 py-3.5 text-[12.5px] text-[#54585a]">{row.schedule.label}</td>
                  <td className="px-5 py-3.5 text-[11.5px] text-[#8a8d8e]">{row.schedule.timezone}{!row.status.open && /holiday/i.test(row.status.reason) && <span className="mt-1 block text-[10.5px] text-[#b97b12]">{row.status.reason}</span>}</td>
                  <td className="px-5 py-3.5">
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${row.status.open ? "bg-[#eef7f0] text-[#16884a]" : "bg-[#f6f4f0] text-[#54585a]"}`}>
                      {row.status.open ? "Open" : "Closed"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[11px] text-[#8a8d8e]">
          Sessions describe when an instrument's market trades. An instrument can be closed for a holiday, or the price feed can be stale, while the weekly session would otherwise be open.
        </p>
      </section>

      <section id="holidays" className="border-t border-[#e5e3df] bg-[#faf9f7]">
        <div className="mx-auto max-w-[1320px] scroll-mt-24 px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="text-[24px] font-extrabold tracking-[-.02em]">Known trading holidays</h2>
          <p className="mt-2 max-w-[720px] text-[13px] leading-6 text-[#54585a]">
            Holiday closures are hard-coded data, not something inferred, so the list below is exactly what the platform will honour.
          </p>
          {holidays.length === 0 ? (
            <div className="mt-6 flex items-start gap-3 rounded-[5px] border border-[#f0dfb5] bg-[#fff9ed] p-5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#b97b12]" />
              <p className="text-[12.5px] leading-6 text-[#8a6d00]">
                No holiday closure falls inside the next twelve months in the configured list. If you are checking a specific exchange holiday, confirm it against the venue's own calendar — an unlisted date is treated as a normal trading day.
              </p>
            </div>
          ) : (
            <div className="mt-6 overflow-hidden rounded-[5px] border border-[#e5e3df] bg-white">
              {holidays.map((holiday) => (
                <div key={holiday.date} className="flex items-center justify-between border-b border-[#eeeae4] px-5 py-3.5 last:border-b-0">
                  <span className="font-mono text-[12.5px] font-bold">{holiday.date}</span>
                  <span className="text-[12px] text-[#54585a]">{holiday.label}</span>
                </div>
              ))}
            </div>
          )}
          <p className="mt-4 text-[11px] leading-5 text-[#8a8d8e]">
            An instrument whose venue is closed for an unlisted holiday is reported as open; its feed then shows no movement and is marked stale, so the gap is visible rather than silent.
          </p>
        </div>
      </section>

      <section id="rollovers" className="mx-auto max-w-[1320px] scroll-mt-24 px-4 py-14 pb-16 sm:px-6 lg:px-8">
        <h2 className="text-[24px] font-extrabold tracking-[-.02em]">Futures CFD rollovers</h2>
        <p className="mt-3 max-w-[720px] text-[13px] leading-7 text-[#54585a]">
          When a futures contract approaches expiry the tradeable contract moves to the next expiry, which can open a gap in price. The dates are set by the venue and differ per contract.
        </p>
        <p className="mt-3 max-w-[720px] text-[13px] leading-7 text-[#54585a]">
          This deployment publishes <b>no rollover schedule</b>, because no venue rollover calendar has been configured. Rollover dates and any associated adjustment will be shown here once the schedule is supplied — until then, check the contract specification with your platform provider before holding a futures position through expiry.
        </p>
      </section>
    </PublicPage>
  );
}
