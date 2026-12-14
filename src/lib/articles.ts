/**
 * Editorial content.
 *
 * Every article here is written for this site and is internally verifiable: it
 * explains how the platform behaves, or how a market mechanism works. There are
 * no invented price forecasts, no "top trader" profiles and no company news
 * that would describe an event this deployment did not have.
 *
 * Adding an article: give it a unique slug, a date, an author and a body of
 * sections. The index, the article route, the sitemap and the tour all read from
 * this one list.
 */

export type ArticleSection = {
  /** Optional sub-heading. Sections without one are plain paragraphs. */
  heading?: string;
  paragraphs: string[];
  /** Rendered as a bulleted list after the paragraphs. */
  bullets?: string[];
};

export type Article = {
  slug: string;
  title: string;
  description: string;
  category: "Education" | "Platform" | "Risk";
  author: string;
  published: string; // ISO date
  readingMinutes: number;
  sections: ArticleSection[];
  related?: string[];
};

export const ARTICLES: Article[] = [
  {
    slug: "understanding-leverage-and-margin",
    title: "Leverage and margin, explained without the sales pitch",
    description:
      "Leverage does not increase your edge. It increases the size of both outcomes and shortens the time you have to be right. Here is the arithmetic.",
    category: "Education",
    author: "AxiTrades desk",
    published: "2026-11-04",
    readingMinutes: 6,
    sections: [
      {
        paragraphs: [
          "A leveraged position is a loan secured against your account equity. You post margin — a fraction of the notional value — and the broker carries the rest. That is the whole mechanism. Everything else follows from it.",
          "The number that matters is not the leverage ratio advertised on a landing page. It is the distance, in price, between where you entered and where your equity runs out.",
        ],
      },
      {
        heading: "The arithmetic",
        paragraphs: [
          "Suppose you buy one lot of EUR/USD at 1.1000 with a 1:100 margin requirement. Notional is 100,000 EUR, so the required margin is roughly 1,100 in your account currency. Your free margin is what remains after that is set aside.",
          "If price falls 100 pips, you have lost 1,000. Against 1,100 of posted margin, that is almost the entire position. At 1:10 leverage the same move costs you a tenth of the margin posted, and you are still in the trade.",
        ],
        bullets: [
          "Position size drives the money at risk, not the leverage ratio.",
          "Leverage determines how quickly an adverse move reaches your margin line.",
          "A stop loss is a decision about price; margin is a decision about survival.",
        ],
      },
      {
        heading: "What a margin call actually is",
        paragraphs: [
          "When margin level — equity divided by used margin — falls below the broker's threshold, the broker may close positions without asking you. This is not a penalty. It is the loan being called in.",
          "The practical consequence: two traders can take the same view on the same market and get completely different outcomes, because one sized the position against their equity and the other sized it against their conviction.",
        ],
      },
      {
        heading: "How this platform shows it",
        paragraphs: [
          "Balance, equity and free margin on the workspace are computed from your actual positions, not estimated. The order ticket will not accept an order when the account cannot carry the margin, and it tells you which check failed.",
        ],
      },
    ],
    related: ["why-spreads-move", "reading-a-quote"],
  },
  {
    slug: "why-spreads-move",
    title: "Why the spread on the same pair changes during the day",
    description:
      "The quoted spread is the price of liquidity, and liquidity thins out. Rollover, news and session handovers are the three times it reliably does.",
    category: "Education",
    author: "AxiTrades desk",
    published: "2026-10-21",
    readingMinutes: 5,
    sections: [
      {
        paragraphs: [
          "A spread is not a fixed fee. It is the gap between the best bid and the best ask in the book at that instant, and that gap widens as liquidity gets more expensive to find.",
          "If you watch the same instrument across a full day you will see it move through three regimes.",
        ],
      },
      {
        heading: "Session handovers",
        paragraphs: [
          "When London closes and New York is thinning out, market makers step back. The same trade that cost 0.8 pips at midday can cost several times that in the late US afternoon. Nothing about the pair changed — only the number of participants willing to take the other side.",
        ],
      },
      {
        heading: "Rollover",
        paragraphs: [
          "At the daily rollover the book resets and financing is applied. Spreads widen briefly on almost every instrument. Stops placed very close to the current price are most exposed at exactly this moment.",
        ],
      },
      {
        heading: "Scheduled news",
        paragraphs: [
          "Rate decisions and payrolls move price and liquidity at the same time. The dangerous combination is not the volatility; it is that a stop can fill far from its level because there was nothing on the other side at that price.",
        ],
        bullets: [
          "Widen your expectations around scheduled releases, not just your stops.",
          "Treat the late US afternoon as a different market from the London morning.",
          "Check what the platform is quoting before you size a position, not after.",
        ],
      },
    ],
    related: ["understanding-leverage-and-margin", "session-hours"],
  },
  {
    slug: "reading-a-quote",
    title: "Reading a quote: bid, ask and why the mid is not the price you get",
    description:
      "The mid is an average that nobody trades at. This is what the two sides of a quote mean and how the platform labels a feed that only publishes one.",
    category: "Education",
    author: "AxiTrades desk",
    published: "2026-10-02",
    readingMinutes: 4,
    sections: [
      {
        paragraphs: [
          "Every two-sided quote has a bid — the price at which the market will buy from you — and an ask, the price at which it will sell to you. You buy at the ask and sell at the bid. The difference is the spread, and it is the first cost of any round trip.",
          "The mid is simply the average of the two. It is a useful reference point for charting, and it is not a price anyone can execute at.",
        ],
      },
      {
        heading: "When a feed publishes only one number",
        paragraphs: [
          "Some data providers publish a single mid price rather than a two-sided quote. Showing that number as both bid and ask would be inventing a spread. This platform instead labels the feed as single-sided and says that executable pricing must come from the broker connection.",
        ],
        bullets: [
          "A mid is a reference, not an offer.",
          "A one-number feed cannot tell you your cost to enter.",
          "The platform names the limitation rather than hiding it.",
        ],
      },
    ],
    related: ["why-spreads-move", "understanding-leverage-and-margin"],
  },
  {
    slug: "session-hours",
    title: "Session hours: why a market can be closed when the news is not",
    description:
      "Instrument schedules follow exchange hours, holidays and the interbank week. A price that has not moved may be a price nobody is making.",
    category: "Platform",
    author: "AxiTrades desk",
    published: "2026-09-18",
    readingMinutes: 5,
    sections: [
      {
        paragraphs: [
          "Forex trades from Sunday evening in New York to Friday evening, but individual instruments do not all follow that week. Metals open later than FX and close with a daily break. Indices follow their underlying exchange, which means their own holidays.",
          "The consequence is a trap that catches new traders: an instrument can look flat because it is closed, not because the market is quiet.",
        ],
      },
      {
        heading: "What the platform enforces",
        paragraphs: [
          "Each instrument carries its own session window and a holiday calendar. The order ticket checks that window before accepting an order and reports the reopening time when the market is shut.",
        ],
        bullets: [
          "Session hours are published per instrument on its market page.",
          "Holiday closures are applied by the same model the ticket uses.",
          "A closed market refuses the order; it does not queue it silently.",
        ],
      },
    ],
    related: ["why-spreads-move", "understanding-leverage-and-margin"],
  },
  {
    slug: "verification-and-why-funding-is-locked",
    title: "Why funding stays locked until verification is approved",
    description:
      "Identity verification is a legal precondition for moving money, not a growth funnel. What we collect, how long it takes, and what you can do in the meantime.",
    category: "Platform",
    author: "Compliance desk",
    published: "2026-08-30",
    readingMinutes: 4,
    sections: [
      {
        paragraphs: [
          "A broker that lets an unverified account deposit and withdraw is either not regulated or not telling you the truth about its controls. Verification exists because the institution moving the money is legally required to know who you are.",
          "This platform enforces it server-side. An unverified account can browse markets, open the workspace and take the demo tour, but a deposit or withdrawal request is refused with an explanation and a link to the verification page.",
        ],
      },
      {
        heading: "What we ask for",
        paragraphs: [
          "A government-issued photo ID and a document showing your address. The check is done by an electronic verification provider where possible, which typically takes minutes; documents that need a person take longer and are targeted within two business days.",
        ],
        bullets: [
          "You can defer verification at sign-up and return to it from the portal.",
          "Funding stays locked until the status reads approved.",
          "A rejected document tells you what specifically to re-submit.",
        ],
      },
      {
        heading: "What happens to your documents",
        paragraphs: [
          "Uploads are stored against your account with a retention period, reviewed by a person or the verifier, and never used for anything except the verification decision. Access to them is audit-logged.",
        ],
      },
    ],
    related: ["account-security-basics"],
  },
  {
    slug: "account-security-basics",
    title: "Account security: what actually stops a takeover",
    description:
      "Strong passwords matter less than you think. A second factor, a short session and a device list are what turn a leaked password into a non-event.",
    category: "Risk",
    author: "Security desk",
    published: "2026-08-12",
    readingMinutes: 6,
    sections: [
      {
        paragraphs: [
          "Most account takeovers do not involve breaking encryption. They involve a password reused on a site that was breached, or a code read from an inbox that was never protected in the first place.",
          "That is why this platform treats the password as the first step rather than the last.",
        ],
      },
      {
        heading: "The four controls that matter",
        paragraphs: [],
        bullets: [
          "A second factor on sign-in, so a password alone is not enough.",
          "Sessions in httpOnly cookies with server-side revocation, so signing out actually ends the session.",
          "A trusted-device list you can clear, so 'remember me' is a decision you can reverse.",
          "A second factor on withdrawals and bank-detail changes, so no single credential can move money.",
        ],
      },
      {
        heading: "What we do on our side",
        paragraphs: [
          "Passwords are hashed with bcrypt. Sign-ins and device changes are audit-logged. Repeated failures lock the account temporarily rather than allowing unlimited guesses. A password reset revokes every session and every remembered device.",
          "We email you when a new device signs in. If that email is ever a surprise, the session list in the account security page is where to end it.",
        ],
      },
    ],
    related: ["verification-and-why-funding-is-locked"],
  },
  {
    slug: "perpetual-futures-vs-cfds",
    title: "Perpetual futures and CFDs are cousins, not twins",
    description:
      "Both are leveraged, both track an underlying, and both charge for holding. The funding mechanism and the venue are where they part company.",
    category: "Education",
    author: "AxiTrades desk",
    published: "2026-07-22",
    readingMinutes: 7,
    sections: [
      {
        paragraphs: [
          "A CFD is a contract between you and the broker. A perpetual future is a contract on an exchange, with no expiry, kept anchored to spot by a periodic funding payment between longs and shorts.",
          "From a trader's chair the two feel similar: leverage, a position that persists, a cost to hold. The difference is who is on the other side and where the price comes from.",
        ],
      },
      {
        heading: "Where the cost lives",
        paragraphs: [
          "A CFD carries financing, typically derived from an interest rate differential. A perpetual carries a funding rate that flips sign with the balance of open interest and is often paid every eight hours.",
        ],
        bullets: [
          "Financing on a CFD tends to be stable and quoted as a rate.",
          "Funding on a perpetual can be volatile and can be paid or received.",
          "Both make a held position cost more than the spread alone.",
        ],
      },
      {
        heading: "What to check before you choose",
        paragraphs: [
          "Ask which venue the price comes from, what the holding cost is at current rates, and whether the instrument trades over the weekend. On this deployment, crypto instruments trade around the clock; the same is not true of an equity index CFD.",
        ],
      },
    ],
    related: ["understanding-leverage-and-margin", "session-hours"],
  },
  {
    slug: "demo-tour-vs-paper-trading",
    title: "Why this demo is a tour, not a paper-trading simulator",
    description:
      "A simulator that manufactures fills teaches you the wrong thing. Here is what the demo shows and why it refuses to fake an execution.",
    category: "Platform",
    author: "AxiTrades desk",
    published: "2026-07-05",
    readingMinutes: 4,
    sections: [
      {
        paragraphs: [
          "Paper trading has a quiet flaw: the fill is always there. No liquidity gap, no rejection, no slippage — just a clean entry at a convenient price. Traders learn that the market accepts their size at their level, which is the one thing live trading will not guarantee.",
          "The demo tour takes a different approach. It shows the real workspace against the real price feed, and says plainly when an action would require a funded, verified account.",
        ],
      },
      {
        heading: "What you can do",
        paragraphs: [],
        bullets: [
          "Watch live quotes across every asset class.",
          "Work through the order ticket and read exactly which gate would stop an order.",
          "Check how margin and free margin respond to position size.",
        ],
      },
      {
        heading: "What it does not do",
        paragraphs: [
          "It does not fill an order, record a position, or create a P&L curve. If it did, the history would be a fiction that looked like evidence.",
        ],
      },
    ],
    related: ["account-security-basics"],
  },
];

export function articleBySlug(slug: string): Article | undefined {
  return ARTICLES.find((article) => article.slug === slug);
}

export function articlesByCategory(category: Article["category"]): Article[] {
  return ARTICLES.filter((article) => article.category === category);
}

export const ARTICLE_CATEGORIES: Array<Article["category"]> = ["Education", "Platform", "Risk"];

/** Newest first. */
export const ARTICLES_SORTED = [...ARTICLES].sort((a, b) => (a.published < b.published ? 1 : -1));
