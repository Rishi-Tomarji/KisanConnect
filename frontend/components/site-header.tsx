import Link from "next/link";
import { Icon } from "@/components/icon";

const navItems = [
  { href: "/marketplace", label: "Marketplace" },
  { href: "/transport", label: "GaadiConnect" },
  { href: "/mandi", label: "Mandi prices" },
  { href: "/services", label: "Services" },
];

function Brand() {
  return (
    <Link aria-label="KisanConnect home" className="brand" href="/">
      <span className="brand-mark"><Icon name="sprout" /></span>
      <span className="brand-name">kisan<span>connect</span><small>GROWING TOGETHER</small></span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="topline"><span>Connecting Farmers, Buyers and Opportunities</span><span className="hidden sm:inline">A brighter future starts at the roots <span aria-hidden="true">✳</span></span></div>
      <header className="site-header">
        <div className="container header-inner">
          <Brand />
          <nav aria-label="Main navigation" className="desktop-nav">
            {navItems.map((item) => <Link href={item.href} key={item.href}>{item.label}</Link>)}
          </nav>
          <div className="header-actions">
            <Link className="login-link" href="/login">Log in</Link>
            <Link className="button button-green header-join" href="/register">Join for free <Icon name="arrow" /></Link>
          </div>
          <details className="mobile-nav">
            <summary aria-label="Open navigation menu"><Icon name="menu" /><span>Menu</span></summary>
            <nav aria-label="Mobile navigation">
              {navItems.map((item) => <Link href={item.href} key={item.href}>{item.label}</Link>)}
              <Link href="/dashboard">Dashboard</Link>
              <Link href="/login">Log in</Link>
              <Link href="/register">Create an account</Link>
            </nav>
          </details>
        </div>
      </header>
    </>
  );
}
