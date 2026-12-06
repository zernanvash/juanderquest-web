import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/lib/auth';
import { RealtimeProvider } from '@/lib/realtime';
import { MobileGuard } from '@/components/MobileGuard';
import { CookieConsent } from '@/components/CookieConsent';
import { WebAnalytics } from '@/components/WebAnalytics';
import { WalletAccessGate } from '@/components/WalletAccessGate';

// Plan 126e: self-hosted by next/font (no render-blocking Google Fonts @import); globals.css font stacks use --font-jakarta.
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-jakarta' });

export const viewport: Viewport = {
  themeColor: '#FAF9F5',
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://juanderquest.app'),
  title: { default: 'JuanDerQuest — Discover Local Journeys', template: '%s | JuanDerQuest' },
  description: 'Discover photographed destinations, trails, and local quests across the Ilocos Region (Region I) on JuanDerQuest.',
  robots: process.env.NEXT_PUBLIC_JDQ_PRESENTATION_MODE === 'true'
    ? { index: false, follow: false, noarchive: true, nocache: true }
    : undefined,
  openGraph: {
    title: 'JuanDerQuest — Discover Local Journeys',
    description: 'Discover photographed destinations and local experiences across the Ilocos Region (Region I).',
    url: '/',
    siteName: 'JuanDerQuest',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'JuanDerQuest community-powered tourism' }],
    locale: 'en_PH',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'JuanDerQuest — Discover Local Journeys',
    description: 'Discover photographed destinations and local experiences across the Ilocos Region (Region I).',
    images: ['/opengraph-image'],
  },
  icons: { icon: '/favicon.ico', apple: '/logo.png' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${jakarta.variable} h-full antialiased overflow-x-clip`}>
      <body className="min-h-full flex flex-col bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)] selection:bg-[var(--color-brand-accent)]/30 overflow-x-clip">
        <a href="#main-content" className="skip-link">Skip to main content</a>
        <AuthProvider>
          <RealtimeProvider>
            <MobileGuard><WalletAccessGate>{children}</WalletAccessGate></MobileGuard>
            <CookieConsent />
            <WebAnalytics />
          </RealtimeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
