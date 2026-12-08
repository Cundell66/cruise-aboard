
import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster"
import { Navbar } from '@/components/navbar';
import { Footer } from '@/components/footer';
import { Analytics } from '@/components/analytics';
import { CookieConsentBanner } from '@/components/cookie-consent-banner';
import { Suspense } from 'react';

export const metadata: Metadata = {
  title: 'Cruise Aboard - Your cruise, handled by Charlie.',
  description: "No call centres. No faceless booking sites. Just Charlie, a real person who finds you the right MSC cruise from Southampton, answers every question and handles the details so you don't have to.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <meta name="business-profile-verification" content="HCtU40juvBd7n5-sLtkI1dSds5SFXfQhB9l2VIHOXaw" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=PT+Sans:wght@400;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased">
        <Navbar />
        {children}
        <Footer />
        <Toaster />
        <CookieConsentBanner />
        <Suspense>
          <Analytics />
        </Suspense>
      </body>
    </html>
  );
}
