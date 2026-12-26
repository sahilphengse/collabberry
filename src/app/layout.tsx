import type { Metadata, Viewport } from 'next';
import { Instrument_Serif, Inter, Space_Grotesk } from 'next/font/google';
import { isTeaser } from '@/lib/launch';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const instrument = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-instrument' });
const grotesk = Space_Grotesk({ subsets: ['latin'], weight: '700', variable: '--font-grotesk' });

export const metadata: Metadata = isTeaser
  ? {
      metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://127.0.0.1:3000'),
      title: 'CollabBerry · Something is ripening',
      description: 'CollabBerry. By invitation only.',
      manifest: '/site.webmanifest',
      openGraph: { title: 'CollabBerry', description: 'Something is ripening. By invitation only.' },
    }
  : {
      metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://127.0.0.1:3000'),
      title: { default: 'CollabBerry · Book creators who sell', template: '%s · CollabBerry' },
      description: 'Fixed-price creator packages, ranked by the sales they drove.',
      manifest: '/site.webmanifest',
      openGraph: { title: 'CollabBerry', description: 'Book creators who sell.' },
    };

export const viewport: Viewport = { themeColor: isTeaser ? '#0A0908' : '#0E0D0C' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${instrument.variable} ${grotesk.variable}`}>
      <body>{children}</body>
    </html>
  );
}
