import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: "Axi - Online Trading Broker | Forex, Crypto, CFDs",
  description: "Trade Forex, Crypto, Commodities & Indices with competitive spreads, fast execution, and professional trading tools.",
  keywords: ["forex trading", "crypto trading", "CFD trading", "MT4", "MT5", "online trading", "financial markets", "AXI"],
  authors: [{ name: "AXI Trading" }],
  robots: "index, follow",
  openGraph: {
    type: "website",
    siteName: "AXI Trading",
    title: "Axi - Online Trading Broker",
    description: "Trade Forex, Crypto, Commodities & Indices with competitive spreads and fast execution.",
    images: [{
      url: "/og-image.jpg",
      width: 1200,
      height: 630,
    }],
  },
  twitter: {
    card: "summary_large_image",
    site: "@axi_trading",
    creator: "@axi_trading",
  },
  icons: {
    icon: "/favicon.svg",
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        {/* Brand face is self-hosted (public/fonts/AxiSaansVF.woff2) so the UI
            never depends on Google Fonts being reachable at build or runtime. */}
        <link rel="preload" href="/fonts/AxiSaansVF.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body className="font-axi-body antialiased">
        {children}
      </body>
    </html>
  );
}
