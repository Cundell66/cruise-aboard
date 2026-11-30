
"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Menu, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useState } from "react";


const shipLinks = [
  { href: "/ships/msc-virtuosa", label: "MSC Virtuosa" },
  { href: "/ships/msc-meraviglia", label: "MSC Meraviglia" },
  { href: "/ships/msc-preziosa", label: "MSC Preziosa" },
];

export function Navbar() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleLinkClick = () => {
    setIsMobileMenuOpen(false);
  };

  const DesktopNavLinks = () => (
    <>
      <Link
        href="/"
        className={cn(
            "text-sm font-medium transition-colors hover:text-primary-foreground/80",
            pathname === "/" ? "text-white" : "text-primary-foreground/60"
        )}
      >
        Home
      </Link>
      
      <Link
        href="/cruises"
        className={cn(
            "text-sm font-medium transition-colors hover:text-primary-foreground/80",
            pathname.startsWith("/cruises") ? "text-white" : "text-primary-foreground/60"
        )}
      >
        Cruises
      </Link>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className={cn(
            "text-sm font-medium transition-colors hover:text-primary-foreground/80 hover:bg-transparent p-0",
            pathname.startsWith("/ships") ? "text-white" : "text-primary-foreground/60"
          )}>
            Ships <ChevronDown className="w-4 h-4 ml-1" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {shipLinks.map(({ href, label }) => (
            <DropdownMenuItem key={href} asChild>
              <Link href={href}>{label}</Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <Link
        href="/articles"
        className={cn(
          "text-sm font-medium transition-colors hover:text-primary-foreground/80",
          pathname.startsWith("/articles") ? "text-white" : "text-primary-foreground/60"
        )}
      >
        Articles
      </Link>

      <Link
        href="/newsletter/"
        aria-current={pathname.startsWith("/newsletter") ? "page" : undefined}
        className={cn(
          "text-sm font-medium transition-colors hover:text-primary-foreground/80",
          pathname.startsWith("/newsletter") ? "text-white" : "text-primary-foreground/60"
        )}
      >
        Newsletter
      </Link>

      <Link
        href="/about"
        className={cn(
            "text-sm font-medium transition-colors hover:text-primary-foreground/80",
            pathname === "/about" ? "text-white" : "text-primary-foreground/60"
        )}
      >
        About Us
      </Link>
      <Link
        href="/quote/"
        aria-current={pathname.startsWith("/quote") ? "page" : undefined}
        className={cn(
          "text-sm font-medium transition-colors hover:text-primary-foreground/80",
          pathname.startsWith("/quote") ? "text-white" : "text-primary-foreground/60"
        )}
      >
        Get a quote
      </Link>
      <Link
        href="/contact"
        className={cn(
            "text-sm font-medium transition-colors hover:text-primary-foreground/80",
            pathname === "/contact" ? "text-white" : "text-primary-foreground/60"
        )}
      >
        Contact
      </Link>
      <Link
        href="/contact"
        className="inline-flex items-center rounded-md bg-accent px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-accent/90"
      >
        Talk To Me Today
      </Link>
    </>
  );

  const MobileNavLinks = () => (
    <>
        <Link href="/" onClick={handleLinkClick} className={cn("block py-2 text-lg font-medium", pathname === "/" ? "text-white" : "text-primary-foreground/60")}>Home</Link>
        <Link href="/cruises" onClick={handleLinkClick} className={cn("block py-2 text-lg font-medium", pathname.startsWith("/cruises") ? "text-white" : "text-primary-foreground/60")}>Cruises</Link>
        <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="ships" className="border-b-0">
                <AccordionTrigger className={cn("py-2 text-lg font-medium hover:no-underline", pathname.startsWith("/ships") ? "text-white" : "text-primary-foreground/60")}>Ships</AccordionTrigger>
                <AccordionContent className="pb-0 pl-4">
                    {shipLinks.map(({ href, label }) => (
                       <Link href={href} key={href} onClick={handleLinkClick} className="block py-2 text-lg font-medium text-primary-foreground/60">{label}</Link>
                    ))}
                </AccordionContent>
            </AccordionItem>
        </Accordion>
        <Link href="/articles" onClick={handleLinkClick} className={cn("block py-2 text-lg font-medium", pathname.startsWith("/articles") ? "text-white" : "text-primary-foreground/60")}>Articles</Link>
        <Link href="/newsletter/" onClick={handleLinkClick} aria-current={pathname.startsWith("/newsletter") ? "page" : undefined} className={cn("block py-2 text-lg font-medium", pathname.startsWith("/newsletter") ? "text-white" : "text-primary-foreground/60")}>Newsletter</Link>
        <Link href="/about" onClick={handleLinkClick} className={cn("block py-2 text-lg font-medium", pathname === "/about" ? "text-white" : "text-primary-foreground/60")}>About Us</Link>
        <Link href="/quote/" onClick={handleLinkClick} aria-current={pathname.startsWith("/quote") ? "page" : undefined} className={cn("block py-2 text-lg font-medium", pathname.startsWith("/quote") ? "text-white" : "text-primary-foreground/60")}>Get a quote</Link>
        <Link href="/contact" onClick={handleLinkClick} className={cn("block py-2 text-lg font-medium", pathname === "/contact" ? "text-white" : "text-primary-foreground/60")}>Contact</Link>
        <Link href="/contact" onClick={handleLinkClick} className="inline-flex items-center rounded-md bg-accent px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-accent/90">Talk To Me Today</Link>
    </>
  );

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-primary shadow-sm">
      <div className="container mx-auto flex h-16 max-w-7xl items-center justify-between px-4 md:px-6">
        <Link href="/" className="flex items-center gap-2">
          <Image src="/cruise-aboard-logo.png" alt="Cruise Aboard Logo" width={1940} height={1100} className="h-10 w-auto rounded-md" />
        </Link>

        {/* Desktop Navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-3 lg:flex xl:gap-6">
          <DesktopNavLinks />
        </nav>

        {/* Mobile Navigation */}
        <div className="lg:hidden">
          <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="h-6 w-6 text-primary-foreground" />
                <span className="sr-only">Toggle navigation menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="overflow-y-auto bg-primary text-primary-foreground">
              <SheetTitle className="sr-only">Site navigation</SheetTitle>
              <SheetDescription className="sr-only">Browse Cruise Aboard pages.</SheetDescription>
              <div className="grid gap-6 p-6">
                 <Link href="/" onClick={handleLinkClick} className="flex items-center gap-2">
                      <Image src="/cruise-aboard-logo.png" alt="Cruise Aboard Logo" width={1940} height={1100} className="h-8 w-auto" />
                  </Link>
                <nav aria-label="Mobile navigation" className="grid gap-4">
                  <MobileNavLinks />
                </nav>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
