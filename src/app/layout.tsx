import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SongPrint - Generative Audio Art',
  description: 'Turn any song into visual art + music DNA',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
