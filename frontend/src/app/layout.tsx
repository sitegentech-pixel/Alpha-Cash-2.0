import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

const BASE_URL = 'https://alphacash.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: 'Alpha Cash — Gestão Financeira Inteligente',
    template: '%s | Alpha Cash',
  },
  description:
    'Controle suas finanças com inteligência artificial. Importe extratos do Nubank, PicPay, Pluxee e Banco do Brasil. Análise automática de gastos, metas e relatórios.',
  keywords: [
    'gestão financeira',
    'controle de gastos',
    'extrato bancário',
    'finanças pessoais',
    'IA financeira',
    'Nubank',
    'PicPay',
    'Pluxee',
    'Banco do Brasil',
  ],
  authors: [{ name: 'Alpha Cash', url: BASE_URL }],
  creator: 'Alpha Cash',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon.png', type: 'image/png', sizes: '32x32' },
    ],
    apple: [
      { url: '/apple-icon.png', sizes: '180x180' },
    ],
    shortcut: '/icon.png',
  },
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    url: BASE_URL,
    siteName: 'Alpha Cash',
    title: 'Alpha Cash — Gestão Financeira Inteligente',
    description:
      'Importe extratos, analise gastos com IA e gerencie suas metas financeiras em um só lugar.',
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        alt: 'Alpha Cash — Gestão Financeira',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Alpha Cash — Gestão Financeira Inteligente',
    description:
      'Importe extratos, analise gastos com IA e gerencie suas metas financeiras.',
    images: ['/opengraph-image'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
};

import { AutoLogoutProvider } from "@/hooks/useAutoLogout";
import { GuidedTour } from "@/components/GuidedTour";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <AutoLogoutProvider>
          {children}
          <GuidedTour />
        </AutoLogoutProvider>
      </body>
    </html>
  );
}
