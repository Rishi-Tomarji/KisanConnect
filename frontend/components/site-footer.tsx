import Link from "next/link";
import { Icon } from "@/components/icon";

const footerLinks = [
  { href: "/marketplace", label: "Marketplace" },
  { href: "/transport", label: "GaadiConnect" },
  { href: "/mandi", label: "Mandi prices" },
  { href: "/services", label: "Agricultural services" },
  { href: "/dashboard", label: "Dashboard preview" },
];

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="grid gap-10 py-12 md:grid-cols-[1.5fr_1fr_1fr] md:py-16">
          <div>
            <Link className="brand footer-brand" href="/">
              <span className="brand-mark"><Icon name="sprout" /></span>
              <span className="brand-name">kisan<span>connect</span><small>GROWING TOGETHER</small></span>
            </Link>
            <p className="mt-5 max-w-sm text-sm leading-6 text-white/65">Connecting Farmers, Buyers and Opportunities. Building a more connected agricultural future, together.</p>
          </div>
          <div>
            <h2 className="footer-heading">Explore</h2>
            <ul className="mt-4 space-y-3">{footerLinks.map((item) => <li key={item.href}><Link className="footer-link" href={item.href}>{item.label}</Link></li>)}</ul>
          </div>
          <div>
            <h2 className="footer-heading">Get in touch</h2>
            <p className="mt-4 text-sm leading-6 text-white/65">Have a question or want to learn more about the project?</p>
            <a className="footer-link mt-4 inline-flex items-center gap-2" href="mailto:hello@kisanconnect.in"><Icon name="mail" /> hello@kisanconnect.in</a>
            <p className="mt-2 text-xs text-white/45">Project contact placeholder</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 py-5 text-xs text-white/50">
          <span>© {new Date().getFullYear()} KisanConnect · Growing together.</span>
          <span>Marketplace and price examples are illustrative previews.</span>
        </div>
      </div>
    </footer>
  );
}
