/**
 * Instrument trading sessions.
 *
 * Sessions are computed in the EXCHANGE's IANA timezone rather than as fixed UTC
 * offsets. That is deliberate: fixed-offset tables are wrong for roughly half the
 * year because New York, London and Sydney each shift on different dates. Using
 * the timezone database means daylight-saving transitions are handled by the
 * platform's own tz data instead of by a hand-maintained offset table.
 *
 * Coverage:
 *   - Per-asset-class weekly windows (open day/time -> close day/time, local).
 *   - Crypto trades continuously and is never reported closed.
 *   - A holiday table, which MUST be reviewed by an operator each quarter — see
 *     HOLIDAYS below. An unlisted holiday is reported as open, which is the
 *     honest failure direction: we never invent a closure.
 *
 * This module decides only whether an instrument's market is open. Whether an
 * order actually executes is a separate gate (`executionConfigured` + broker).
 */

export type AssetClass = "forex" | "metals" | "energy" | "indices" | "shares" | "crypto";

export type SessionWindow = {
  /** 0 = Sunday … 6 = Saturday, in the exchange timezone. */
  openDay: number;
  openHour: number;
  openMinute: number;
  closeDay: number;
  closeHour: number;
  closeMinute: number;
};

export type MarketSchedule = {
  timezone: string;
  /** Weekly windows. More than one for markets with a daily break. */
  windows: SessionWindow[];
  /** Human label, e.g. "Sun 22:00 – Fri 22:00 (New York)". */
  label: string;
};

/**
 * Weekly schedules by asset class.
 *
 * FX and metals follow the interbank week: opens Sunday 17:00 New York, closes
 * Friday 17:00 New York. Expressing it in New York time means the GMT clock time
 * for the open/close moves correctly with US daylight saving.
 */
const SCHEDULES: Record<AssetClass, MarketSchedule> = {
  forex: {
    timezone: "America/New_York",
    windows: [{ openDay: 0, openHour: 17, openMinute: 0, closeDay: 5, closeHour: 17, closeMinute: 0 }],
    label: "Sun 17:00 – Fri 17:00 (New York)",
  },
  metals: {
    timezone: "America/New_York",
    windows: [{ openDay: 0, openHour: 18, openMinute: 0, closeDay: 5, closeHour: 17, closeMinute: 0 }],
    label: "Sun 18:00 – Fri 17:00 (New York)",
  },
  energy: {
    timezone: "America/New_York",
    windows: [{ openDay: 0, openHour: 18, openMinute: 0, closeDay: 5, closeHour: 17, closeMinute: 0 }],
    label: "Sun 18:00 – Fri 17:00 (New York)",
  },
  indices: {
    timezone: "America/New_York",
    windows: [{ openDay: 0, openHour: 18, openMinute: 0, closeDay: 5, closeHour: 17, closeMinute: 0 }],
    label: "Sun 18:00 – Fri 17:00 (New York)",
  },
  shares: {
    // US cash equity hours only. Extended sessions are broker-specific, so we
    // report the regular session rather than guessing at an extended one.
    timezone: "America/New_York",
    windows: [{ openDay: 1, openHour: 9, openMinute: 30, closeDay: 5, closeHour: 16, closeMinute: 0 }],
    label: "Mon–Fri 09:30 – 16:00 (New York)",
  },
  crypto: {
    timezone: "UTC",
    // Empty windows = always open.
    windows: [],
    label: "24 hours, 7 days",
  },
};

/**
 * Market holidays, keyed by exchange-local ISO date (YYYY-MM-DD).
 *
 * IMPORTANT: this list is data, not logic. It is short on purpose and must be
 * extended by an operator before the dates it covers run out. An instrument whose
 * market is closed for an unlisted holiday will be reported open — the feed will
 * show no movement and `isQuoteFresh` will mark it stale, so the failure is
 * visible rather than silent, but it is still a gap.
 *
 * Source to confirm against: the relevant exchange calendar (NYSE for shares and
 * US indices, CME for metals/energy, and the interbank calendar for FX).
 */
const HOLIDAYS: Record<string, string> = {
  // New York
  "2026-12-25": "Christmas Day",
  "2027-01-01": "New Year's Day",
  "2027-01-18": "Martin Luther King Jr. Day",
  "2027-02-15": "Presidents' Day",
  "2027-04-02": "Good Friday",
  "2027-05-31": "Memorial Day",
  "2027-07-05": "Independence Day (observed)",
  "2027-09-06": "Labor Day",
  "2027-11-25": "Thanksgiving Day",
  "2027-12-24": "Christmas Day (observed)",
};

export type MarketStatus = {
  open: boolean;
  /** Human-readable reason, always populated. */
  reason: string;
  /** Present when the market is closed and a reopening time is knowable. */
  opensAt: string | null;
  label: string;
  timezone: string;
  /** True when the class never closes (crypto). */
  alwaysOpen: boolean;
};

/** Local wall-clock parts for an instant, in a given IANA timezone. */
function localParts(at: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const weekdayIndex = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  // Intl can return "24" for midnight in some environments; normalise to 0.
  const hour = Number(get("hour")) % 24;
  return {
    day: weekdayIndex,
    hour,
    minute: Number(get("minute")),
    isoDate: `${get("year")}-${get("month")}-${get("day")}`,
    minutesOfWeek: (((weekdayIndex + 7) % 7) * 1440) + (hour * 60) + Number(get("minute")),
  };
}

/** Map a platform symbol onto an asset class. Mirrors categoryOf in the UI. */
export function assetClassOf(symbol: string): AssetClass {
  const s = symbol.toUpperCase();
  if (/^(BTC|ETH|SOL|XRP|LTC|ADA|DOGE|BNB|AVAX|DOT)/.test(s)) return "crypto";
  if (/^(XAU|XAG|XPT|XPD|COPPER)/.test(s)) return "metals";
  if (/^(USOIL|UKOIL|WTI|BRENT|NATGAS)/.test(s)) return "energy";
  if (/^(US500|US30|NAS100|GER40|UK100|JPN225|SPX|NDX)/.test(s)) return "indices";
  if (/^[A-Z]{6}$/.test(s)) return "forex";
  return "shares";
}

export function scheduleFor(symbol: string): MarketSchedule {
  return SCHEDULES[assetClassOf(symbol)];
}

/**
 * Is this instrument's market open at `at`?
 * Crypto is always open. Everything else is evaluated against the exchange-local
 * weekday and holiday calendar.
 */
export function marketStatus(symbol: string, at: Date = new Date()): MarketStatus {
  const schedule = scheduleFor(symbol);
  const base = {
    label: schedule.label,
    timezone: schedule.timezone,
    alwaysOpen: schedule.windows.length === 0,
  };

  if (schedule.windows.length === 0) {
    return { ...base, open: true, reason: "This market trades continuously.", opensAt: null };
  }

  const local = localParts(at, schedule.timezone);
  const holiday = HOLIDAYS[local.isoDate];
  if (holiday) {
    return {
      ...base,
      open: false,
      reason: `Closed for ${holiday}.`,
      opensAt: nextOpen(schedule, at),
    };
  }

  for (const window of schedule.windows) {
    const openMinutes = window.openDay * 1440 + window.openHour * 60 + window.openMinute;
    const closeMinutes = window.closeDay * 1440 + window.closeHour * 60 + window.closeMinute;
    const now = local.minutesOfWeek;
    const isOpen = openMinutes <= closeMinutes
      ? now >= openMinutes && now < closeMinutes
      : now >= openMinutes || now < closeMinutes; // window wraps the week end
    if (isOpen) {
      return { ...base, open: true, reason: `Open — ${schedule.label}.`, opensAt: null };
    }
  }

  return {
    ...base,
    open: false,
    reason: `Closed — ${schedule.label}.`,
    opensAt: nextOpen(schedule, at),
  };
}

/**
 * Find the next opening instant by stepping forward in 15-minute increments over
 * the next eight days. Simple, always terminates, and DST-correct because every
 * comparison is re-evaluated in the exchange timezone.
 */
function isOpenAt(schedule: MarketSchedule, at: Date): boolean {
  const local = localParts(at, schedule.timezone);
  if (HOLIDAYS[local.isoDate]) return false;
  for (const window of schedule.windows) {
    const openMinutes = window.openDay * 1440 + window.openHour * 60 + window.openMinute;
    const closeMinutes = window.closeDay * 1440 + window.closeHour * 60 + window.closeMinute;
    const now = local.minutesOfWeek;
    const open = openMinutes <= closeMinutes
      ? now >= openMinutes && now < closeMinutes
      : now >= openMinutes || now < closeMinutes;
    if (open) return true;
  }
  return false;
}

function nextOpen(schedule: MarketSchedule, from: Date): string | null {
  const coarseMs = 15 * 60_000;
  const limit = from.getTime() + 8 * 24 * 60 * 60_000;

  // Coarse pass: find the first 15-minute slot that is open.
  let coarse: number | null = null;
  for (let t = from.getTime() + coarseMs; t < limit; t += coarseMs) {
    if (isOpenAt(schedule, new Date(t))) { coarse = t; break; }
  }
  if (coarse === null) return null;

  // Refine to the minute so the reported reopening time is the real boundary
  // rather than wherever the coarse grid happened to land.
  const minuteMs = 60_000;
  let boundary = coarse;
  for (let t = coarse - minuteMs; t > coarse - coarseMs; t -= minuteMs) {
    if (isOpenAt(schedule, new Date(t))) boundary = t;
    else break;
  }
  return new Date(boundary).toISOString();
}
