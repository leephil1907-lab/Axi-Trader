import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.axitrades.com"),
  title: "AxiTrades | Trading Platform & Market Access",
  description: "Explore available markets, manage your trading activity and access your account through the AxiTrades web platform.",
  keywords: ["AxiTrades", "markets", "trading platform", "forex", "CFDs", "market access", "account management"],
  authors: [{ name: "AxiTrades" }],
  robots: "index, follow",
  openGraph: {
    type: "website",
    siteName: "AxiTrades",
    title: "AxiTrades | Trading Platform & Market Access",
    description: "Explore available markets and manage your trading activity through the AxiTrades web platform.",
    images: [{ url: "/og-image.jpg", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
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
    <html lang="en" className={inter.variable}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className="font-axi-body antialiased">
        {children}
      </body>
    </html>
  );
}
