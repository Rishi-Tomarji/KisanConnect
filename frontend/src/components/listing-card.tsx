import { Link } from "react-router-dom"
import { Icon } from "./icon"
import { Badge } from "./ui/Badge"
import { cn } from "@/utils/cn"
import type { MandiReferencePrice } from "@/types/product"

export interface ListingCardProps {
  listing: {
    id?: string
    name: string
    nameHi?: string
    farmerName?: string
    grade?: string
    location: string
    price: string | number
    pricePerKg?: number | null
    quantity: string
    unit?: string
    harvestDate?: string
    deliveryOption?: string
    distanceKm?: number | null
    mandiReferencePrice?: MandiReferencePrice
    image: string
    verified?: boolean
    organic?: boolean
  }
  showPrice?: boolean
  showAvailability?: boolean
  onNegotiate?: () => void
  onAddToCart?: () => void
  onCompare?: () => void
  className?: string
}

export function ListingCard({
  listing,
  showPrice = true,
  showAvailability = true,
  onNegotiate,
  onAddToCart,
  onCompare,
  className,
}: ListingCardProps) {
  const formattedPrice =
    typeof listing.price === "number"
      ? listing.price.toLocaleString("en-IN")
      : listing.price

  return (
    <article className={cn("card card-hover group overflow-hidden flex flex-col", className)}>
      <div className="relative aspect-[4/3] overflow-hidden bg-stone-100 dark:bg-stone-800">
        <img
          src={listing.image}
          alt={listing.name}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
        />
        {listing.verified && (
          <div className="absolute top-3 left-3">
            <Badge variant="success" dot>
              Verified
            </Badge>
          </div>
        )}
        {listing.organic && (
          <div className="absolute top-3 right-3">
            <Badge variant="info" dot>
              Organic
            </Badge>
          </div>
        )}
      </div>

      <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-semibold text-stone-900 line-clamp-1">{listing.name}</h3>
              {listing.nameHi && listing.nameHi !== listing.name && (
                <p className="text-xs font-medium text-primary-700">{listing.nameHi}</p>
              )}
            </div>
            {listing.grade && (
              <span className="text-xs font-medium text-primary-700 bg-primary-50 px-2 py-0.5 rounded-full shrink-0">
                {listing.grade}
              </span>
            )}
          </div>

          {listing.farmerName && (
            <p className="text-xs text-stone-600 line-clamp-1">
              🌾 {listing.farmerName}
            </p>
          )}

          <p className="text-xs text-stone-600 flex items-center gap-1">
            <Icon name="pin" className="h-3.5 w-3.5 shrink-0" />
            <span className="line-clamp-1">
              {listing.location}
              {listing.distanceKm != null && ` · ~${listing.distanceKm} km`}
            </span>
          </p>

          {showAvailability && (
            <p className="text-xs text-stone-500 flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <Icon name="box" className="h-3.5 w-3.5 shrink-0" />
                {listing.quantity}
              </span>
              {listing.harvestDate && <span>· Harvest: {listing.harvestDate.slice(0, 10)}</span>}
            </p>
          )}
        </div>

        <div className="pt-2.5 border-t border-stone-100 space-y-2">
          {showPrice && (
            <div>
              <div className="flex items-baseline justify-between">
                <p className="text-xl font-bold text-stone-900">₹{formattedPrice}</p>
                <p className="text-xs text-stone-500">
                  per {listing.unit || "quintal"}
                  {listing.pricePerKg != null && listing.unit !== "kg" ? ` (₹${listing.pricePerKg}/kg)` : ""}
                </p>
              </div>
              {listing.mandiReferencePrice?.available && (
                <p className="text-[11px] text-stone-500 mt-0.5 line-clamp-1">
                  Mandi Ref: {listing.mandiReferencePrice.rangeDisplay}
                  {!listing.mandiReferencePrice.isLiveVerified && " · Indicative"}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {onAddToCart && (
              <button
                type="button"
                onClick={onAddToCart}
                className="btn-outline text-xs px-2.5 py-1.5 flex-1"
              >
                <Icon name="shopping-cart" className="h-3.5 w-3.5" />
                Add
              </button>
            )}
            {onNegotiate && (
              <button
                type="button"
                onClick={onNegotiate}
                className="btn-outline text-xs px-2.5 py-1.5"
              >
                Offer
              </button>
            )}
            {onCompare && (
              <button
                type="button"
                onClick={onCompare}
                className="btn-ghost text-xs px-2 py-1.5"
                title="Compare sellers"
              >
                Compare
              </button>
            )}
            <Link
              to={`/marketplace/${listing.id || "seed-prod-sunil"}`}
              className="btn-primary text-xs px-3 py-1.5 flex-1 text-center"
            >
              Details
            </Link>
          </div>
        </div>
      </div>
    </article>
  )
}
