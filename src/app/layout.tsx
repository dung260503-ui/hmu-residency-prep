import React, { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Inter, JetBrains_Mono, Newsreader } from 'next/font/google';
import 'katex/dist/katex.min.css';
import './globals.css';
import { AppProvider } from '@/context/AppContext';
import { AppShell } from '@/components/AppShell';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-be-vietnam-pro',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const newsreader = Newsreader({
  subsets: ['latin', 'vietnamese'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-newsreader',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'HMU Residency Prep — Hệ thống Ôn thi Nội trú Y Hà Nội & CCHN Quốc gia',
  description:
    'Nền tảng ôn thi Bác sĩ Nội trú Đại học Y Hà Nội & 128 CCHN Quốc gia chuẩn y khoa quốc tế (AMBOSS / UpToDate): 321 bài tích hợp, NotebookLM đa nguồn, Trắc nghiệm & Case lâm sàng, Anki FSRS và đồng bộ Cloud Realtime 24/7.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'HMU Prep',
  },
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#0f3d82' },
    { media: '(prefers-color-scheme: dark)', color: '#09101f' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${beVietnamPro.variable} ${inter.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <body className="antialiased min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] selection:bg-[#0f3d82]/15 selection:text-[#0b2f66] dark:selection:bg-blue-500/25 dark:selection:text-blue-100">
        <AppProvider>
          <Suspense fallback={<div className="min-h-screen bg-[var(--bg-canvas)]" />}>
            <AppShell>{children}</AppShell>
          </Suspense>
        </AppProvider>
      </body>
    </html>
  );
}
