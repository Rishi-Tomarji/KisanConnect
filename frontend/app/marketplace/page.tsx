import { ListingCard } from "@/components/listing-card";
import { PreviewNotice } from "@/components/preview-notice";
import { PreviewPage } from "@/components/preview-page";
import { produceListings } from "@/lib/mock-data";

export default async function MarketplacePage({
  searchParams,
}: {
  searchParams: Promise<{ crop?: string; location?: string }>;
}) {
  const params = await searchParams;
  const cropQuery = params.crop?.trim().toLowerCase() ?? "";
  const locationQuery = params.location?.trim().toLowerCase() ?? "";
  const listings = produceListings.filter((listing) =>
    listing.name.toLowerCase().includes(cropQuery) &&
    listing.location.toLowerCase().includes(locationQuery)
  );

  return (
    <PreviewPage eyebrow="The KisanConnect marketplace" title="Good produce. Good connections." description="Browse sample produce listings. These examples are local preview data, not live inventory or offers.">
      <PreviewNotice>Search filters illustrative listings only. There are no live listings, sellers, or transactions.</PreviewNotice>
      <form action="/marketplace" className="search-panel mt-6">
        <label className="search-field">
          <span className="search-icon" aria-hidden="true">⌕</span>
          <span className="min-w-0 flex-1"><span className="block text-xs font-semibold uppercase tracking-wider text-stone-500">Crop</span><input aria-label="Filter demo listings by crop" name="crop" defaultValue={params.crop} placeholder="Search demo crops" /></span>
        </label>
        <label className="search-field">
          <span className="search-icon" aria-hidden="true">⌖</span>
          <span className="min-w-0 flex-1"><span className="block text-xs font-semibold uppercase tracking-wider text-stone-500">Location</span><input aria-label="Filter demo listings by location" name="location" defaultValue={params.location} placeholder="Filter by location" /></span>
        </label>
        <button className="button button-green search-button" type="submit">Filter examples</button>
      </form>
      <p className="mt-7 text-sm text-stone-600">{listings.length} sample {listings.length === 1 ? "listing" : "listings"}</p>
      {listings.length > 0 ? (
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{listings.map((item) => <ListingCard key={item.name} listing={item} />)}</div>
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center text-stone-600">No example listings match those filters.</div>
      )}
      <p className="mt-5 text-xs text-stone-500">*All listing names, quantities, locations, and prices shown are illustrative mock data.</p>
    </PreviewPage>
  );
}
