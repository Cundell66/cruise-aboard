import Link from "next/link";

export function Footer() {
  return (
    <footer className="w-full text-center p-4 mt-8 border-t-4 text-sm text-muted-foreground">
      <nav className="flex flex-wrap justify-center gap-x-6 gap-y-2 mb-4 font-medium">
        <Link href="/newsletter/" className="hover:text-primary transition-colors">Newsletter</Link>
        <Link href="/terms" className="hover:text-primary transition-colors">Terms &amp; Conditions</Link>
        <Link href="/privacy" className="hover:text-primary transition-colors">Privacy Policy</Link>
        <Link href="/cookies" className="hover:text-primary transition-colors">Cookie Policy</Link>
      </nav>
      <p>&copy; {new Date().getFullYear()} Cruise Aboard. All Rights Reserved.</p>
      <p> All cruises shown are subject to availability. Prices are per person based on double occupancy, they are subject to change and may vary without notice. </p>
      <p> These offers are valid on new bookings only, on selected sailings and subject to availability by MSC Cruises.</p>
      <p> It is not combinable with any other offer and can be withdrawn at any time without notice.</p>
      <p> Cruise Aboard acts as retail agents for ATOL protected tour operators.</p>
      <p> Cruise Aboard is an affiliate for Not Just Travel, who are a trading division of Hays Travel Limited. </p>
      <p> Registered address: Gilbridge House, Keel Square, Sunderland, SR1 3HA.</p>
      <p> Registered Company Number: 1990682. ABTA no. K9413.</p>
      <p className="mt-3 text-xs text-muted-foreground/70">
        Hero photo: MSC Virtuosa in Geirangerfjord by Virtual-Pano, CC BY-SA 4.0, via Wikimedia Commons.
      </p>
    </footer>
  );
}
