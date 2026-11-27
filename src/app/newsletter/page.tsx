import type { Metadata } from "next";
import Link from "next/link";
import { NewsletterForm } from "@/components/newsletter-form";

export const metadata: Metadata = {
  title: "Newsletter | Cruise Aboard",
  description: "Sign up for Charlie’s MSC cruise tips, practical advice and cruise offers.",
};

export default function NewsletterPage() {
  return (
    <main className="container mx-auto max-w-4xl p-4 md:p-8">
      <h1 className="font-headline text-3xl md:text-4xl font-bold text-primary/90 mb-6 text-center">
        Newsletter
      </h1>
      <NewsletterForm />
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Read our <Link href="/privacy/" className="underline hover:text-primary">privacy policy</Link>.
      </p>
    </main>
  );
}
