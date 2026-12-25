import type { Metadata } from 'next';
import './globals.css';
import { SITE_CONFIG } from '@/config/site';
import { TutorProvider } from '@/components/TutorContext';
import { AppShell } from '@/components/AppShell';

export const metadata: Metadata = {
  title: `${SITE_CONFIG.appName} — ${SITE_CONFIG.tagline}`,
  description:
    'Free Tamil Nadu State Board (Samacheer Kalvi) Class 11 Physics AI Tutor with 3D formulas, Marks-Recipe numericals, 6-year PYQs, YouTube lessons, and Voice RAG.',
  manifest: '/manifest.json',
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
