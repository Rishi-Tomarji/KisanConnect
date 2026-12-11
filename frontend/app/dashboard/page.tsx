import Link from "next/link";
import { Icon } from "@/components/icon";
import { PreviewNotice } from "@/components/preview-notice";
import { PreviewPage } from "@/components/preview-page";

const tiles = [
  { label: "Marketplace activity", value: "12", note: "Illustrative monthly views", icon: "chart" as const },
  { label: "Saved connections", value: "08", note: "Example dashboard metric", icon: "users" as const },
  { label: "Price watchlist", value: "04", note: "Sample crops followed", icon: "leaf" as const },
];

export default function DashboardPage() {
  return (
    <PreviewPage eyebrow="Your KisanConnect space" title="A dashboard that grows with you." description="A visual preview of how a personalized dashboard may bring marketplace, mandi, and transport updates together.">
      <PreviewNotice>All activity, counts, and updates on this page are illustrative. No user account or live data is connected.</PreviewNotice>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((tile) => <article className="metric-card" key={tile.label}><span className="service-icon"><Icon name={tile.icon} /></span><p className="mt-5 text-sm text-stone-500">{tile.label}</p><p className="mt-1 text-3xl font-semibold text-stone-900">{tile.value}</p><p className="mt-2 text-xs text-stone-500">{tile.note}</p></article>)}
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="content-card"><h2 className="text-lg font-semibold text-stone-900">Your next steps</h2><ul className="mt-4 space-y-4 text-sm text-stone-600"><li className="flex items-center gap-3"><span className="check-dot">1</span>Explore the sample produce marketplace</li><li className="flex items-center gap-3"><span className="check-dot">2</span>See how mandi prices could be presented</li><li className="flex items-center gap-3"><span className="check-dot">3</span>Discover the GaadiConnect concept</li></ul></section>
        <section className="content-card"><h2 className="text-lg font-semibold text-stone-900">Explore KisanConnect</h2><p className="mt-3 text-sm leading-6 text-stone-600">These links lead to informational previews. Account-specific features are not connected yet.</p><div className="mt-5 flex flex-wrap gap-3"><Link className="button button-green" href="/marketplace">Marketplace <Icon name="arrow" /></Link><Link className="button button-outline" href="/mandi">Mandi prices <Icon name="arrow" /></Link></div></section>
      </div>
    </PreviewPage>
  );
}
