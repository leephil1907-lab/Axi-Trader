"use client";

import { DollarSign, Bitcoin, BarChart3, Gem, Building2 } from "lucide-react";

/**
 * Instrument badges.
 *
 * The eleven most-traded instruments use the official Axi symbol artwork
 * (self-contained SVGs served from /images/symbols). Everything else falls back
 * to a category glyph so no instrument ever renders a broken image — the badge
 * is decorative, so a missing file must degrade, not fail.
 */

const OFFICIAL_BADGES: Record<string, string> = {
  EURUSD: "/images/symbols/EURUSD.svg",
  GBPUSD: "/images/symbols/GBPUSD.svg",
  USDJPY: "/images/symbols/USDJPY.svg",
  GBPJPY: "/images/symbols/GBPJPY.svg",
  XAUUSD: "/images/symbols/XAUUSD.svg",
  XAUEUR: "/images/symbols/XAUEUR.svg",
  XAUAUD: "/images/symbols/XAUAUD.svg",
  XAGUSD: "/images/symbols/XAGUSD.svg",
  BTCUSD: "/images/symbols/BTCUSD.svg",
  ETHUSD: "/images/symbols/ETHUSD.svg",
  XRPUSD: "/images/symbols/XRPUSD.svg",
};

interface AssetIconProps {
  symbol: string;
  size?: number;
  className?: string;
}

export default function AssetIcon({ symbol, size = 32, className = "" }: AssetIconProps) {
  const badge = OFFICIAL_BADGES[symbol];

  if (badge) {
    // Official artwork is a wide currency-pair mark (72x45), not a round icon —
    // give it a 16:10 box so nothing is cropped away.
    const width = Math.round(size * 1.6);
    return (
      <span className={`inline-flex shrink-0 items-center justify-center ${className}`} style={{ width, height: size }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={badge} alt="" aria-hidden="true" width={width} height={size} className="h-full w-full object-contain" loading="lazy" />
      </span>
    );
  }

  const glyphSize = Math.round(size * 0.5);
  const renderGlyph = () => {
    if (/BTC|ETH|XRP|SOL|ADA|DOGE/.test(symbol)) return <Bitcoin size={glyphSize} className="text-white" />;
    if (/XAU|XAG|OIL|BRENT|NATGAS|COPPER/.test(symbol)) return <Gem size={glyphSize} className="text-white" />;
    if (/US30|US500|NAS|UK100|GER|JPN/.test(symbol)) return <BarChart3 size={glyphSize} className="text-white" />;
    if (/TSLA|AAPL|MSFT|GOOGL|AMZN|NVDA|META/.test(symbol)) return <Building2 size={glyphSize} className="text-white" />;
    return <DollarSign size={glyphSize} className="text-white" />;
  };

  const background = (() => {
    if (symbol.includes("BTC")) return "#F7931A";
    if (symbol.includes("ETH")) return "#627EEA";
    if (symbol.includes("XRP")) return "#23292F";
    if (symbol.includes("SOL")) return "#14F195";
    if (symbol.includes("XAU")) return "#B08D2E";
    if (symbol.includes("XAG")) return "#8A8D8E";
    if (/OIL|BRENT|NATGAS/.test(symbol)) return "#1A1A1A";
    if (/US30|US500|NAS/.test(symbol)) return "#1A1A1A";
    if (symbol.includes("UK100")) return "#012169";
    if (symbol.includes("GER40")) return "#8A6D00";
    if (symbol.includes("JPN225")) return "#BC002D";
    if (symbol.includes("EUR")) return "#003399";
    if (symbol.includes("GBP")) return "#012169";
    if (symbol.includes("JPY")) return "#BC002D";
    if (symbol.includes("AUD")) return "#1B3A6B";
    if (symbol.includes("CAD")) return "#C8102E";
    if (symbol.includes("CHF")) return "#DA291C";
    return "#D31C2B";
  })();

  return (
    <span
      role="img"
      aria-label={symbol}
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${className}`}
      style={{ width: size, height: size, backgroundColor: background }}
    >
      {renderGlyph()}
    </span>
  );
}
