import { PreviewNotice } from "@/components/preview-notice";
import { PreviewPage } from "@/components/preview-page";
import { mandiPrices } from "@/lib/mock-data";

export default function MandiPage() {
  return (
    <PreviewPage eyebrow="Mandi price preview" title="See the bigger picture at market." description="A clear, simple view of how market price information could appear for India's farming community.">
      <PreviewNotice>All crop prices and markets below are fictional sample data for visual preview only. They are not current mandi prices.</PreviewNotice>
      <div className="price-card mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm text-stone-500">Illustrative market snapshot</p><h2 className="mt-1 text-xl font-semibold text-stone-900">Example prices by market</h2></div><span className="mock-pill">Demo data · Not for trading</span></div>
        <div className="mt-5 overflow-x-auto"><table className="price-table"><thead><tr><th scope="col">Crop</th><th scope="col">Example market</th><th scope="col">Example price</th><th scope="col">Unit</th></tr></thead><tbody>{mandiPrices.map((item) => <tr key={item.crop}><th scope="row">{item.crop}</th><td>{item.market}</td><td className="font-semibold text-stone-900">₹{item.price}</td><td>per quintal</td></tr>)}</tbody></table></div>
      </div>
    </PreviewPage>
  );
}
