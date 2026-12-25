import type { Metadata, Viewport } from 'next';
import './globals.css';
import { SITE_CONFIG } from '@/config/site';
import { TutorProvider } from '@/components/TutorContext';
import { AppShell } from '@/components/AppShell';

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  title: `${SITE_CONFIG.appName} — ${SITE_CONFIG.tagline}`,
  description:
    'Free Tamil Nadu State Board (Samacheer Kalvi) Class 11 Physics AI Tutor with 3D formulas, Marks-Recipe numericals, 6-year PYQs, YouTube lessons, WhatsApp Doubt Group, and Voice RAG.',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    title: SITE_CONFIG.appName,
    statusBarStyle: 'black-translucent',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body>
        <TutorProvider>
          <AppShell>{children}</AppShell>
        </TutorProvider>
      </body>
    </html>
  );
}
