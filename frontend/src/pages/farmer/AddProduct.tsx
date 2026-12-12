import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PageHeader } from '@/components/DashboardParts'
import { Badge, Button, Input } from '@/components/ui'
import { useAuth } from '@/contexts/AuthContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { api } from '@/services/api'
import { compressImageFile } from '@/utils/imageCompression'
import type { CatalogueItem, Product } from '@/types/product'

const MAX_PHOTO_BYTES = 3 * 1024 * 1024

export default function AddProduct() {
  const { id } = useParams<{ id: string }>()
  const isEdit = !!id
  const navigate = useNavigate()
  const { user } = useAuth()
  const { t } = useLanguage()

  const [catalogueId, setCatalogueId] = useState('')
  const [name, setName] = useState('')
  const [nameHi, setNameHi] = useState('')
  const [categoryId, setCategoryId] = useState('cat-veg')
  const [price, setPrice] = useState('')
  const [unit, setUnit] = useState<'kg' | 'quintal' | 'ton' | 'piece' | 'bunch' | 'bag'>('kg')
  const [quantity, setQuantity] = useState('50')
  const [grade, setGrade] = useState<'Standard' | 'Good' | 'Premium'>('Good')
  const [harvestDate, setHarvestDate] = useState(new Date().toISOString().slice(0, 10))
  const [village, setVillage] = useState((user as { village?: string } | null)?.village || 'Demo Village: Pimpalgaon')
  const [district, setDistrict] = useState((user as { district?: string } | null)?.district || 'Nashik')
  const [stateName, setStateName] = useState((user as { state?: string } | null)?.state || 'Maharashtra')
  const [deliveryOption, setDeliveryOption] = useState<'farmer_delivery' | 'gaadiconnect' | 'both'>('both')
  const [description, setDescription] = useState('')
  const [isOrganic, setIsOrganic] = useState(false)
  const [minAcceptablePrice, setMinAcceptablePrice] = useState('')
  const [moisturePercent, setMoisturePercent] = useState('')
  const [packaging, setPackaging] = useState('Standard 50 kg Sack / Crate')
  const [isScheduledHarvest, setIsScheduledHarvest] = useState(false)
  const [expectedHarvestDate, setExpectedHarvestDate] = useState('')
  const [photos, setPhotos] = useState<string[]>([])
  const [compressing, setCompressing] = useState(false)
  const [saving, setSaving] = useState(false)

  const { data: catalogue = [] } = useQuery<CatalogueItem[]>({
    queryKey: ['product-catalogue'],
    queryFn: async () => {
      const res = await api.get<{ data: CatalogueItem[] }>('/products/catalogue')
      return res.data.data
    },
  })

  useEffect(() => {
    if (!id) return
    api.get<Product>(`/products/${id}`).then((res) => {
      const p = res.data
      setCatalogueId(p.catalogueId || '')
      setName(p.name)
      setNameHi(p.nameHi || '')
      setCategoryId(p.categoryId)
      setPrice(String(p.price))
      setUnit((p.unit as typeof unit) || 'kg')
      setQuantity(String(p.availableQuantity))
      setGrade((p.grade as typeof grade) || 'Good')
      setHarvestDate((p.harvestDate || '').slice(0, 10) || new Date().toISOString().slice(0, 10))
      setVillage(p.village || '')
      setDistrict(p.farmDistrict || 'Nashik')
      setStateName(p.farmState || 'Maharashtra')
      setDeliveryOption(p.deliveryOption || 'both')
      setDescription(p.description)
      setIsOrganic(p.isOrganic)
      setMinAcceptablePrice(p.minAcceptablePrice ? String(p.minAcceptablePrice) : '')
      setMoisturePercent(p.moisturePercent != null ? String(p.moisturePercent) : '')
      setPackaging(p.packaging || 'Standard 50 kg Sack / Crate')
      setIsScheduledHarvest(Boolean(p.isScheduledHarvest))
      setExpectedHarvestDate(p.expectedHarvestDate ? p.expectedHarvestDate.slice(0, 10) : '')
      setPhotos(p.images || [])
    }).catch(() => {})
  }, [id])

  const selectedCatalogue =
    catalogue.find((c) => c.id === catalogueId) ||
    catalogue.find((c) => c.name.toLowerCase() === name.trim().toLowerCase() || c.nameHi === nameHi.trim())

  const handleCatalogueSelect = (catIdValue: string) => {
    setCatalogueId(catIdValue)
    const found = catalogue.find((c) => c.id === catIdValue)
    if (!found) return
    setName(found.name)
    setNameHi(found.nameHi)
    setCategoryId(found.categoryId)
    setUnit(found.defaultUnit as typeof unit)
    if (photos.length === 0) setPhotos([found.image])
    // Pre-fill only if farmer hasn't typed a price yet (never overwrite farmer's own price!)
    if (!price) {
      setPrice(String(found.referenceModalPerUnit))
    }
  }

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (!files.length) return
    if (photos.length + files.length > 5) {
      toast.error(t('Maximum 5 crop photographs allowed', 'अधिकतम 5 फोटो की अनुमति है'))
      return
    }
    setCompressing(true)
    try {
      const nextPhotos: string[] = []
      for (const file of files) {
        if (!file.type.startsWith('image/')) {
          toast.error(t('Please choose image files only', 'कृपया केवल फोटो फाइल चुनें'))
          continue
        }
        if (file.size > MAX_PHOTO_BYTES * 2) {
          toast.error(t('Raw photo must be under 6 MB', 'फोटो 6 MB से कम होनी चाहिए'))
          continue
        }
        const compressed = await compressImageFile(file)
        nextPhotos.push(compressed)
      }
      if (nextPhotos.length) {
        setPhotos((prev) => [...prev, ...nextPhotos].slice(0, 5))
        toast.success(t('Photos compressed & added', 'फोटो संपीड़ित करके जोड़ी गईं'))
      }
    } catch {
      toast.error(t('Failed to process image', 'फोटो प्रोसेस नहीं हो सकी'))
    } finally {
      setCompressing(false)
      e.target.value = ''
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!price || Number(price) <= 0) {
      toast.error(t('Asking price must be positive', 'बिक्री मूल्य 0 से अधिक होना चाहिए'))
      return
    }
    setSaving(true)
    try {
      const payload = {
        catalogueId: catalogueId || undefined,
        name,
        nameHi: nameHi || name,
        categoryId,
        price: Number(price),
        unit,
        quantity: Number(quantity),
        grade,
        harvestDate,
        village,
        district,
        state: stateName,
        deliveryOption,
        description,
        isOrganic,
        minAcceptablePrice: minAcceptablePrice ? Number(minAcceptablePrice) : undefined,
        moisturePercent: moisturePercent ? Number(moisturePercent) : undefined,
        packaging: packaging || undefined,
        isScheduledHarvest,
        expectedHarvestDate: isScheduledHarvest ? expectedHarvestDate || harvestDate : undefined,
        manualPriceUnverified: !selectedCatalogue,
        images: photos.length ? photos : undefined,
      }
      if (isEdit && id) {
        await api.patch(`/products/${id}`, {
          name: payload.name,
          nameHi: payload.nameHi,
          price: payload.price,
          minAcceptablePrice: payload.minAcceptablePrice,
          unit: payload.unit,
          availableQuantity: payload.quantity,
          grade: payload.grade,
          harvestDate: payload.harvestDate,
          moisturePercent: payload.moisturePercent,
          packaging: payload.packaging,
          isScheduledHarvest: payload.isScheduledHarvest,
          expectedHarvestDate: payload.expectedHarvestDate,
          village: payload.village,
          district: payload.district,
          state: payload.state,
          deliveryOption: payload.deliveryOption,
          description: payload.description,
          isOrganic: payload.isOrganic,
          images: payload.images,
        })
        toast.success(t('Product listing updated!', 'फसल सूची अपडेट हो गई!'))
      } else {
        await api.post('/products', payload)
        toast.success(t('Product listed in marketplace!', 'फसल बाज़ार में प्रकाशित हो गई!'))
      }
      navigate('/farmer/products')
    } catch {
      toast.error(t('Could not save product (check permissions and fields)', 'फसल सहेजी नहीं जा सकी'))
    } finally {
      setSaving(false)
    }
  }

  // Compute optional suggested selling price preview for the farmer
  const refForUnit = selectedCatalogue
    ? unit === 'kg'
      ? selectedCatalogue.referencePerKg
      : unit === 'quintal'
        ? selectedCatalogue.referencePerQuintal
        : unit === 'ton' && selectedCatalogue.referencePerKg
          ? round2(selectedCatalogue.referencePerKg * 1000)
          : unit === 'bag' && selectedCatalogue.referencePerKg
            ? round2(selectedCatalogue.referencePerKg * 50)
            : selectedCatalogue.referenceModalPerUnit
    : null
  const gradeMult = grade === 'Premium' ? 1.05 : grade === 'Good' ? 1.02 : 1.0
  const suggestedMin = refForUnit ? round2(refForUnit * gradeMult * 0.96) : null
  const suggestedMax = refForUnit ? round2(refForUnit * gradeMult * 1.06) : null

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      <PageHeader
        title={isEdit ? t('Edit Produce Listing', 'फसल सूची संपादित करें') : t('List Produce for Sale', 'नई फसल बेचने के लिए जोड़ें')}
        subtitle={t('You control your own selling price; Mandi reference prices are shown beside it to guide you.', 'अपना बिक्री मूल्य स्वयं तय करें; मंडी संदर्भ भाव पास में दिखाया गया है।')}
      />

      <form onSubmit={handleSubmit} className="card p-6 space-y-5">
        {/* Catalogue Quick Picker */}
        <div>
          <label className="label">{t('Choose from Indian Crop Catalogue (Optional)', 'फसल कैटलॉग से चुनें (वैकल्पिक)')}</label>
          <select value={catalogueId} onChange={(e) => handleCatalogueSelect(e.target.value)} className="input">
            <option value="">{t('-- Select Vegetable, Grain, or Pulse --', '-- सब्ज़ी, अनाज या दाल चुनें --')}</option>
            <optgroup label={t('Vegetables (सब्ज़ियां)', 'सब्ज़ियां (Vegetables)')}>
              {catalogue.filter((c) => c.categoryId === 'cat-veg').map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameHi} ({c.name}) · Ref {c.referenceDisplay}
                </option>
              ))}
            </optgroup>
            <optgroup label={t('Grains & Pulses (अनाज व दालें)', 'अनाज व दालें (Grains & Pulses)')}>
              {catalogue.filter((c) => c.categoryId === 'cat-grain').map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameHi} ({c.name}) · Ref {c.referenceDisplay}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t('Product Name (English)', 'फसल का नाम (English)')} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Potato" required />
          <Input label={t('Product Name (Hindi)', 'फसल का नाम (हिंदी)')} value={nameHi} onChange={(e) => setNameHi(e.target.value)} placeholder="उदा. आलू" />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label">{t('Category', 'श्रेणी')}</label>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="input">
              <option value="cat-veg">{t('Vegetables', 'सब्ज़ियां')}</option>
              <option value="cat-grain">{t('Grains & Pulses', 'अनाज व दालें')}</option>
              <option value="cat-fruit">{t('Fruits', 'फल')}</option>
              <option value="cat-spice">{t('Spices', 'मसाले')}</option>
            </select>
          </div>
          <div>
            <label className="label">{t('Quality / Grade', 'गुणवत्ता / ग्रेड')}</label>
            <select value={grade} onChange={(e) => setGrade(e.target.value as typeof grade)} className="input">
              <option value="Standard">Standard</option>
              <option value="Good">Good</option>
              <option value="Premium">Premium</option>
            </select>
          </div>
          <Input label={t('Harvest Date', 'कटाई तारीख')} type="date" value={harvestDate} onChange={(e) => setHarvestDate(e.target.value)} required />
        </div>

        {/* Three-Tier Pricing Section */}
        <div className="rounded-2xl border border-primary-200 bg-primary-50/50 p-4 space-y-3">
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label={t('Farmer Asking Price (₹)', 'आपका बिक्री भाव (₹)')}
              type="number"
              step="0.01"
              min={0.5}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
            />
            <div>
              <label className="label">{t('Unit', 'इकाई')}</label>
              <select value={unit} onChange={(e) => setUnit(e.target.value as typeof unit)} className="input">
                <option value="kg">kg (किलो)</option>
                <option value="quintal">quintal (100 kg)</option>
                <option value="ton">ton (1000 kg)</option>
                <option value="piece">piece (नग)</option>
                <option value="bunch">bunch (गड्डी)</option>
                <option value="bag">bag (50 kg बोरी)</option>
              </select>
            </div>
            <Input label={t('Available Quantity', 'उपलब्ध मात्रा')} type="number" step="0.1" min={0.1} value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
          </div>

          {selectedCatalogue ? (
            <div className="grid gap-2 sm:grid-cols-2 text-xs pt-1">
              <div className="rounded-xl bg-white p-3 border border-stone-200">
                <p className="font-bold text-stone-700">{t('1. Mandi Reference Price', '1. मंडी संदर्भ भाव')}</p>
                <p className="text-primary-800 font-bold mt-0.5">{selectedCatalogue.referenceDisplay}</p>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  {selectedCatalogue.mandiName} · {selectedCatalogue.source}
                </p>
              </div>
              <div className="rounded-xl bg-white p-3 border border-stone-200">
                <p className="font-bold text-stone-700">{t('2. Suggested Selling Range', '2. सुझाया गया भाव दायरा')}</p>
                <p className="text-primary-800 font-bold mt-0.5">
                  {suggestedMin && suggestedMax ? `₹${suggestedMin}–₹${suggestedMax} / ${unit}` : selectedCatalogue.referenceDisplay}
                </p>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  {t('Advisory only — your asking price is never overwritten.', 'केवल सलाह — आपका दाम बदला नहीं जाएगा।')}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-amber-800">
              {t('Custom crop: manual price will be shown as farmer-entered (not independently verified).', 'कस्टम फसल: आपका भाव स्वतंत्र मंडी डेटा से सत्यापित नहीं माना जाएगा।')}
            </p>
          )}
        </div>

        {/* Location & Delivery */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label={t('Village', 'गांव')} value={village} onChange={(e) => setVillage(e.target.value)} required />
          <Input label={t('District', 'जिला')} value={district} onChange={(e) => setDistrict(e.target.value)} required />
          <Input label={t('State', 'राज्य')} value={stateName} onChange={(e) => setStateName(e.target.value)} required />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 items-end">
          <div>
            <label className="label">{t('Delivery Option', 'डिलीवरी विकल्प')}</label>
            <select value={deliveryOption} onChange={(e) => setDeliveryOption(e.target.value as typeof deliveryOption)} className="input">
              <option value="both">{t('Farmer Delivery or GaadiConnect', 'किसान डिलीवरी या गाड़ी कनेक्ट दोनों')}</option>
              <option value="farmer_delivery">{t('Farmer Delivery Only', 'केवल किसान डिलीवरी')}</option>
              <option value="gaadiconnect">{t('GaadiConnect Transport Only', 'केवल गाड़ी कनेक्ट')}</option>
            </select>
          </div>
          <div>
            <label className="label">{t('Crop Photos (Up to 5, Auto-Compressed)', 'फसल फोटो (अधिकतम 5, ऑटो-कम्प्रेस्ड)')}</label>
            <input
              type="file"
              multiple
              accept="image/*"
              capture="environment"
              onChange={handlePhotoUpload}
              disabled={compressing}
              className="input py-2 text-xs"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label={t('Min Acceptable Price (Optional ₹)', 'न्यूनतम स्वीकार्य भाव (₹)')}
            type="number"
            step="0.5"
            min={0.5}
            value={minAcceptablePrice}
            onChange={(e) => setMinAcceptablePrice(e.target.value)}
            placeholder={t('Floor price', 'न्यूनतम भाव')}
          />
          <Input
            label={t('Moisture % (if measured)', 'नमी % (यदि मापा गया)')}
            type="number"
            step="0.5"
            min={0}
            max={60}
            value={moisturePercent}
            onChange={(e) => setMoisturePercent(e.target.value)}
            placeholder="e.g. 11.5"
          />
          <Input
            label={t('Packaging', 'पैकिंग')}
            value={packaging}
            onChange={(e) => setPackaging(e.target.value)}
            placeholder="50 kg Sack / Crate"
          />
        </div>

        <div className="rounded-xl border border-stone-200 dark:border-stone-700 p-4 space-y-3 bg-stone-50 dark:bg-stone-900/40">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-stone-800 dark:text-stone-200 cursor-pointer">
            <input
              type="checkbox"
              checked={isScheduledHarvest}
              onChange={(e) => setIsScheduledHarvest(e.target.checked)}
            />
            {t('Scheduled Future Harvest (Accept pre-harvest buyer interest)', 'आगामी कटाई बुकिंग (अग्रिम मांग स्वीकार करें)')}
          </label>
          {isScheduledHarvest && (
            <Input
              label={t('Expected Harvest Date', 'अनुमानित कटाई तारीख')}
              type="date"
              value={expectedHarvestDate || harvestDate}
              onChange={(e) => setExpectedHarvestDate(e.target.value)}
            />
          )}
        </div>

        {photos.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            {photos.map((src, idx) => (
              <div key={idx} className="relative group">
                <img src={src} alt={`Crop preview ${idx + 1}`} className="h-20 w-24 rounded-xl object-cover border border-stone-200" />
                <button
                  type="button"
                  onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                  className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center shadow"
                  aria-label="Remove photo"
                >
                  ✕
                </button>
              </div>
            ))}
            <Badge variant="success">{photos.length}/5 {t('Photos ready', 'फोटो तैयार')}</Badge>
          </div>
        )}

        <div>
          <label className="label">{t('Description (Optional)', 'विवरण (वैकल्पिक)')}</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="input"
            placeholder={t('Sorting, packaging, moisture, pickup notes...', 'पैकिंग, ग्रेड और पिकअप की जानकारी...')}
          />
        </div>

        <label className="inline-flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
          <input type="checkbox" checked={isOrganic} onChange={(e) => setIsOrganic(e.target.checked)} />
          {t('Certified Organic Produce', 'प्रमाणित जैविक (Organic) उपज')}
        </label>

        <div className="flex gap-3 pt-2">
          <Button type="submit" loading={saving}>{isEdit ? t('Update Listing', 'सूची अपडेट करें') : t('Publish Listing', 'बाज़ार में प्रकाशित करें')}</Button>
          <Button type="button" variant="outline" onClick={() => navigate('/farmer/products')}>{t('Cancel', 'रद्द करें')}</Button>
        </div>
      </form>
    </div>
  )
}

function round2(n: number) {
  return Math.round(n * 100) / 100
}
