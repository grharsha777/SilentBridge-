import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SilentBridge — Real-time Indian Sign Language Platform',
  description: 'Enterprise-grade real-time ISL translation. Converts between text and Indian Sign Language with confidence-aware output, privacy-first processing, and bilingual English/Hindi support.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#f8f9fa" />
      </head>
      <body>{children}</body>
    </html>
  );
}
