import type { Metadata } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import Providers from '@/components/Providers';
import './globals.css';

const body = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });
const head = Space_Grotesk({ subsets: ['latin'], variable: '--font-head', weight: ['500', '600', '700'], display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'GameAkashic AI', template: '%s – GameAkashic AI' },
  description: 'The Gaming Intelligence Platform: cited advice, versioned game data, builds and guides.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${head.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
