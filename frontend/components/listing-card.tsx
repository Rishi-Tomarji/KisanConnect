import { Icon } from "@/components/icon";
import type { ProduceListing } from "@/lib/mock-data";

export function ListingCard({ listing }: { listing: ProduceListing }) {
  return (
    <article className="listing-card">
      <div className="listing-photo" role="img" aria-label={`${listing.name} produce`} style={{ backgroundImage: `url("${listing.image}")` }}>
        <span className="listing-tag">Demo listing</span>
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-stone-900">{listing.name}</h3>
          <span className="text-xs text-stone-500">{listing.grade}</span>
        </div>
        <p className="mt-1 flex items-center gap-1 text-xs text-stone-500"><Icon name="pin" />{listing.location}</p>
        <div className="mt-4 flex items-end justify-between border-t border-stone-100 pt-3">
          <span><strong className="text-lg text-green-900">₹{listing.price}</strong><small className="ml-1 text-xs text-stone-500">/quintal*</small></span>
          <span className="text-xs text-stone-500">{listing.quantity}</span>
        </div>
      </div>
    </article>
  );
}
