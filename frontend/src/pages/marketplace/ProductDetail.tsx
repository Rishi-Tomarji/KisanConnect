import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Badge, Button, Input, LoadingScreen } from '@/components/ui'
import { Icon } from '@/components/icon'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { api } from '@/services/api'
import type { Product } from '@/types/product'

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user, demoLogin } = useAuth()
  const { addItem } = useCart()
  const { t } = useLanguage()

  const queryClient = useQueryClient()
  const [qty, setQty] = useState(1)
  const [activePhotoIdx, setActivePhotoIdx] = useState(0)
  const [offerPrice, setOfferPrice] = useState('')
  const [offerNote, setOfferNote] = useState('')
  const [sendingOffer, setSendingOffer] = useState(false)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewComment, setReviewComment] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)

  const { data: product, isLoading } = useQuery<Product>({
    queryKey: ['product', id],
    enabled: !!id,
    queryFn: async () => {
      const res = await api.get<Product>(`/products/${id}`, { buyerDistrict: 'Pune' })
      return res.data
    },
  })

  const { data: peerSellers = [] } = useQuery<Product[]>({
    queryKey: ['compare-detail', product?.name],
    enabled: !!product?.name,
    queryFn: async () => {
      const res = await api.get<{ data: Product[] }>('/products/compare', {
        name: product!.name,
        buyerDistrict: 'Pune',
      })
      return res.data.data.filter((p) => p.id !== product?.id)
    },
  })

  const { data: favorites = [] } = useQuery<{ id: string; targetId: string }[]>({
    queryKey: ['favorites'],
    enabled: !!user,
    queryFn: async () => {
      const res = await api.get<{ data: { id: string; targetId: string }[] }>('/marketplace/favorites')
      return res.data.data
    },
  })

  const { data: reviewsData } = useQuery<{
    averageRating: number
    count: number
    data: {
      id: string
      buyerName: string
      rating: number
      comment: string
      verifiedPurchase: boolean
      createdAt: string
    }[]
  }>({
    queryKey: ['farmer-reviews', product?.farmerId],
    enabled: !!product?.farmerId,
    queryFn: async () => {
      const res = await api.get<{
        averageRating: number
        count: number
        data: {
          id: string
          buyerName: string
          rating: number
          comment: string
          verifiedPurchase: boolean
          createdAt: string
        }[]
      }>(`/marketplace/reviews/${product!.farmerId}`)
      return res.data
    },
  })

  const isFavorited = !!product && favorites.some((f) => f.targetId === product.id)

  const handleToggleFavorite = async () => {
    if (!product) return
    if (!user) {
      toast.error(t('Please sign in to save favorites', 'पसंदीदा जोड़ने के लिए लॉगिन करें'))
      return
    }
    try {
      if (isFavorited) {
        await api.delete(`/marketplace/favorites/${product.id}`)
        toast.success(t('Removed from saved crops', 'पसंदीदा से हटाया गया'))
      } else {
        await api.post('/marketplace/favorites', {
          targetType: 'product',
          targetId: product.id,
          label: product.name,
        })
        toast.success(t('Saved to your favorites', 'पसंदीदा में सहेजा गया'))
      }
      await queryClient.invalidateQueries({ queryKey: ['favorites'] })
    } catch {
      toast.error('Could not update favorites')
    }
  }

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!product) return
    setSubmittingReview(true)
    try {
      if (!user) {
        await demoLogin('consumer', 'seed-buyer-amit')
      }
      await api.post('/marketplace/reviews', {
        farmerId: product.farmerId,
        productId: product.id,
        rating: reviewRating,
        comment: reviewComment,
      })
      setReviewComment('')
      toast.success(t('Review submitted!', 'समीक्षा दर्ज हो गई!'))
      await queryClient.invalidateQueries({ queryKey: ['farmer-reviews', product.farmerId] })
    } catch {
      toast.error(t('Could not submit review (duplicate reviews blocked)', 'समीक्षा दर्ज नहीं हो सकी'))
    } finally {
      setSubmittingReview(false)
    }
  }

  if (isLoading) return <LoadingScreen />

  if (!product) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-stone-900">Product not found</h1>
        <Link to="/marketplace" className="btn-primary mt-4">
          Back to Marketplace
        </Link>
      </div>
    )
  }

  const handleAddToCart = () => {
    addItem(
      {
        productId: product.id,
        name: product.name,
        price: product.price,
        unit: product.unit,
        image: product.images[0],
        farmerName: product.farmerName,
        farmLocation: product.farmLocation,
      },
      qty
    )
    toast.success(t(`Added ${qty} ${product.unit} of ${product.name} to cart`, `${product.name} कार्ट में जोड़ा गया`))
  }

  const handleSendOffer = async (e: React.FormEvent) => {
    e.preventDefault()
    setSendingOffer(true)
    try {
      if (!user) {
        await demoLogin('consumer', 'seed-buyer-amit')
        toast.success(t('Signed into Buyer Demo Amit to negotiate', 'खरीदार अमित के रूप में लॉगिन हुआ'))
      }
      await api.post('/negotiations/offers', {
        conversationId: 'conv-1',
        productId: product.id,
        amount: Number(offerPrice || product.price * 0.95),
        quantity: qty,
        unit: product.unit,
        message: offerNote || `Purchase/Counteroffer for ${qty} ${product.unit}`,
      })
      toast.success(t('Counteroffer sent to farmer!', 'किसान को प्रस्ताव भेज दिया गया!'))
      navigate('/chat/conv-1')
    } catch {
      toast.error(t('Failed to send offer', 'प्रस्ताव भेजने में त्रुटि'))
    } finally {
      setSendingOffer(false)
    }
  }

  const mRef = product.mandiReferencePrice
  const sug = product.suggestedSellingPrice

  return (
    <div className="container mx-auto px-4 py-10 space-y-10">
      <Link to="/marketplace" className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900">
        <Icon name="arrow-left" className="h-4 w-4" /> {t('Back to Marketplace', 'बाज़ार पर वापस जाएं')}
      </Link>

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="relative card overflow-hidden aspect-[4/3] bg-stone-100">
            <img
              src={product.images[activePhotoIdx] || product.images[0]}
              alt={product.name}
              className="w-full h-full object-cover"
            />
            {product.images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setActivePhotoIdx((i) => (i - 1 + product.images.length) % product.images.length)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/55 text-white font-bold flex items-center justify-center"
                  aria-label="Previous image"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => setActivePhotoIdx((i) => (i + 1) % product.images.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/55 text-white font-bold flex items-center justify-center"
                  aria-label="Next image"
                >
                  ›
                </button>
              </>
            )}
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {product.images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActivePhotoIdx(i)}
                  className={`h-16 w-20 rounded-xl overflow-hidden border-2 shrink-0 ${
                    i === activePhotoIdx ? 'border-primary-600' : 'border-stone-200 opacity-75'
                  }`}
                >
                  <img src={img} alt={`${product.name} ${i + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Badge variant="default">{product.categoryName}</Badge>
              {product.grade && <Badge variant="primary">{product.grade}</Badge>}
              {product.farmerVerified && <Badge variant="success" dot>Verified Farm</Badge>}
              {product.isOrganic && <Badge variant="info" dot>Organic</Badge>}
              {product.isScheduledHarvest && (
                <Badge variant="warning">
                  🌱 {t('Scheduled Harvest:', 'आगामी कटाई:')} {product.expectedHarvestDate?.slice(0, 10)}
                </Badge>
              )}
              <button
                type="button"
                onClick={handleToggleFavorite}
                className="ml-auto btn-outline py-1 px-3 text-xs"
              >
                {isFavorited ? '❤️ Saved' : '🤍 Save'}
              </button>
            </div>
            <h1 className="text-3xl font-bold text-stone-900">
              {product.name} {product.nameHi && product.nameHi !== product.name ? `(${product.nameHi})` : ''}
            </h1>
            <p className="mt-2 text-sm text-stone-600 flex items-center gap-1.5">
              <Icon name="pin" className="h-4 w-4 text-primary-700" />
              {product.farmLocation}
              {product.distanceKm != null ? ` (~${product.distanceKm} km)` : ''} · <strong>{product.farmerName}</strong>
              <span className="text-amber-600 font-semibold">★ {product.farmerRating?.toFixed(1) || '4.8'}</span>
            </p>
            <p className="text-xs text-stone-500 mt-1">
              {t('Harvest Date:', 'कटाई तारीख:')} {product.harvestDate?.slice(0, 10) || 'Recent'}
              {product.moisturePercent != null ? ` · ${t('Moisture:', 'नमी:')} ${product.moisturePercent}%` : ''}
              {product.packaging ? ` · ${product.packaging}` : ''}
              {` · ${t('Delivery:', 'डिलीवरी:')} ${product.deliveryOption || 'Farmer / GaadiConnect'}`}
            </p>
          </div>

          <p className="text-stone-700 leading-relaxed">{product.description}</p>

          {/* Three Separate Prices */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-primary-50 border border-primary-200 p-4">
              <p className="text-[11px] font-bold uppercase text-primary-800">{t('1. Farmer Selling Price', '1. किसान बिक्री भाव')}</p>
              <p className="text-2xl font-bold text-stone-900 mt-1">
                ₹{product.price.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-stone-600">
                per {product.unit}
                {product.farmerSellingPrice?.pricePerKg ? ` (₹${product.farmerSellingPrice.pricePerKg}/kg)` : ''}
              </p>
            </div>

            <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4">
              <p className="text-[11px] font-bold uppercase text-stone-500">{t('2. Mandi Reference', '2. मंडी संदर्भ भाव')}</p>
              <p className="text-sm font-bold text-stone-900 mt-1">{mRef?.rangeDisplay || 'N/A'}</p>
              <p className="text-[11px] text-stone-500 mt-1">
                {mRef?.mandiName} · {mRef?.isLiveVerified ? 'Verified Live' : 'Indicative Sample'}
                {mRef?.isStale ? ' (Verify locally)' : ''}
              </p>
            </div>

            <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4">
              <p className="text-[11px] font-bold uppercase text-stone-500">{t('3. Suggested Range', '3. सुझाया गया दायरा')}</p>
              <p className="text-sm font-bold text-stone-900 mt-1">
                {sug?.available ? `₹${sug.minPerUnit}–₹${sug.maxPerUnit}/${sug.unit}` : 'Manual entry'}
              </p>
              <p className="text-[11px] text-stone-500 mt-1">{t('Available:', 'उपलब्ध:')} {product.availableQuantity} {product.unit}</p>
            </div>
          </div>

          {/* Purchase & Bulk Request */}
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-36">
              <Input
                label={t(`Quantity (${product.unit})`, `मात्रा (${product.unit})`)}
                type="number"
                min={product.minOrderQuantity}
                max={product.availableQuantity}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
              />
            </div>
            <Button onClick={handleAddToCart} className="flex-1">
              <Icon name="shopping-cart" className="h-4 w-4" /> {t('Add to Cart', 'कार्ट में जोड़ें')}
            </Button>
            <Button variant="outline" onClick={() => { handleAddToCart(); navigate('/cart') }}>
              {t('Purchase / Bulk Order', 'अभी खरीदें')}
            </Button>
          </div>

          {/* Counteroffer / Negotiation */}
          <form onSubmit={handleSendOffer} className="card p-5 space-y-3 border-primary-200 bg-primary-50/40">
            <h3 className="font-semibold text-stone-900 flex items-center gap-2">
              <Icon name="message-circle" className="h-4 w-4 text-primary-700" />
              {t('Make a Counteroffer or Negotiate with Farmer', 'किसान से सीधे भाव-तोल / काउंटर ऑफर करें')}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label={t(`Your Counteroffer (₹/${product.unit})`, `आपका प्रस्ताव (₹/${product.unit})`)}
                type="number"
                placeholder={String(Math.round(product.price * 0.94))}
                value={offerPrice}
                onChange={(e) => setOfferPrice(e.target.value)}
                required
              />
              <Input
                label={t('Message / Pickup Note', 'संदेश')}
                placeholder={t('Bulk pickup tomorrow...', 'कल सुबह पिकअप कर सकते हैं...')}
                value={offerNote}
                onChange={(e) => setOfferNote(e.target.value)}
              />
            </div>
            <Button type="submit" variant="secondary" loading={sendingOffer}>
              {t('Send Counteroffer & Open Chat', 'प्रस्ताव भेजें और चैट खोलें')}
            </Button>
          </form>
        </div>
      </div>

      {/* Digital Crop QR Identity & Verified Seller Reviews */}
      <div className="grid gap-6 lg:grid-cols-[0.8fr_1.4fr]">
        <div className="card p-6 flex items-center gap-4 h-fit">
          <img
            src={`https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(
              `KisanConnect Crop|${product.id}|${product.name}|${product.grade || 'Good'}|Verified:${product.farmerVerified}`
            )}`}
            alt={`Crop QR ${product.id}`}
            className="h-24 w-24 rounded-xl border border-stone-200 bg-white p-1.5 shrink-0"
            loading="lazy"
          />
          <div className="space-y-1 text-xs">
            <p className="font-bold text-stone-900 text-sm">{t('Digital Crop QR Identity', 'डिजिटल फसल QR पहचान')}</p>
            <p className="text-stone-600">{product.name} · {product.grade || 'Good'}</p>
            <p className="text-stone-500">{t('Ref ID:', 'संदर्भ ID:')} {product.id}</p>
            <p className="text-emerald-700 font-medium">
              {product.farmerVerified ? t('Verified Seller Account', 'सत्यापित विक्रेता') : t('Self-reported listing', 'स्व-घोषित सूची')}
            </p>
          </div>
        </div>

        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-stone-900">
              {t('Farmer Ratings & Reviews', 'किसान रेटिंग और समीक्षाएं')} ({reviewsData?.count ?? 0})
            </h2>
            <span className="text-sm font-bold text-amber-600">
              ★ {reviewsData?.averageRating ?? product.farmerRating ?? 4.8} / 5
            </span>
          </div>

          <form onSubmit={handleSubmitReview} className="grid gap-3 sm:grid-cols-[120px_1fr_auto] items-end border-b border-stone-200 pb-4">
            <div>
              <label className="label">{t('Rating', 'रेटिंग')}</label>
              <select
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value))}
                className="input py-2"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{n} ★</option>
                ))}
              </select>
            </div>
            <Input
              label={t('Write quality & delivery review', 'गुणवत्ता और डिलीवरी अनुभव लिखें')}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder={t('Fresh produce, accurate weight...', 'ताज़ा उपज और सही तौल...')}
              minLength={4}
              required
            />
            <Button type="submit" size="sm" loading={submittingReview}>{t('Post Review', 'समीक्षा भेजें')}</Button>
          </form>

          {(!reviewsData || reviewsData.data.length === 0) ? (
            <p className="text-xs text-stone-500">{t('No buyer reviews yet for this seller.', 'इस किसान के लिए अभी कोई समीक्षा नहीं है।')}</p>
          ) : (
            <div className="space-y-3">
              {reviewsData.data.slice(0, 5).map((rev) => (
                <div key={rev.id} className="rounded-xl bg-stone-50 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-stone-900">
                      {rev.buyerName} · {'★'.repeat(rev.rating)}
                    </span>
                    {rev.verifiedPurchase && <Badge variant="success">Verified Purchase</Badge>}
                  </div>
                  <p className="text-stone-700">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Compare Multiple Farmers Selling This Same Product */}
      {peerSellers.length > 0 && (
        <div className="card p-6 space-y-4">
          <h2 className="text-lg font-bold text-stone-900">
            {t(`Compare Other Farmers Selling ${product.name}`, `${product.name} बेचने वाले अन्य किसान`)}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 border-b border-stone-200">
                <tr>
                  <th className="p-3">{t('Farmer', 'किसान')}</th>
                  <th className="p-3">{t('Location', 'स्थान')}</th>
                  <th className="p-3">{t('Grade', 'ग्रेड')}</th>
                  <th className="p-3">{t('Stock', 'उपलब्ध')}</th>
                  <th className="p-3">{t('Asking Price', 'किसान भाव')}</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {peerSellers.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3 font-semibold">{p.farmerName}</td>
                    <td className="p-3">{p.farmLocation}</td>
                    <td className="p-3">{p.grade}</td>
                    <td className="p-3">{p.availableQuantity} {p.unit}</td>
                    <td className="p-3 font-bold text-primary-800">₹{p.price}/{p.unit}</td>
                    <td className="p-3">
                      <Link to={`/marketplace/${p.id}`} className="btn-outline py-1.5 px-3 text-xs">
                        {t('Compare', 'देखें')}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
