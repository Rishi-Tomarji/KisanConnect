import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '@/contexts/AuthContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { Button, Input } from '@/components/ui'
import { Icon } from '@/components/icon'
import { api } from '@/services/api'

export default function Register() {
  const { register } = useAuth()
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [village, setVillage] = useState('')
  const [district, setDistrict] = useState('')
  const [stateName, setStateName] = useState('')
  const [pincode, setPincode] = useState('')
  const [lookingUpPin, setLookingUpPin] = useState(false)
  const [preferredLanguage, setPreferredLanguage] = useState<'hi' | 'en'>('hi')

  const handleLookupPincode = async () => {
    const clean = pincode.trim()
    if (!/^\d{6}$/.test(clean)) {
      toast.error(t('Enter a valid 6-digit Indian PIN code.', 'सही 6 अंकों का भारतीय पिनकोड दर्ज करें।'))
      return
    }
    setLookingUpPin(true)
    try {
      const res = await api.get<{
        district: string
        state: string
        block?: string
        villageSuggestions?: string[]
      }>(`/geo/pincode/${clean}`)
      if (res.data.district) setDistrict(res.data.district)
      if (res.data.state) setStateName(res.data.state)
      if (!village && res.data.villageSuggestions?.length) {
        setVillage(res.data.villageSuggestions[0])
      }
      toast.success(
        t(
          `Auto-filled ${res.data.district}, ${res.data.state}`,
          `${res.data.district}, ${res.data.state} भर दिया गया`
        )
      )
    } catch {
      toast.error(t('Could not find PIN code details.', 'पिनकोड की जानकारी नहीं मिली।'))
    } finally {
      setLookingUpPin(false)
    }
  }
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'farmer' | 'consumer' | 'transport'>('farmer')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 8) {
      toast.error(t('Password must be at least 8 characters.', 'पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।'))
      return
    }
    setSubmitting(true)
    try {
      const user = await register({
        name,
        email,
        password,
        role,
        phone: phone || undefined,
        village: village || undefined,
        district: district || undefined,
        state: stateName || undefined,
        preferredLanguage,
      })
      toast.success(t('Account created successfully!', 'खाता सफलतापूर्वक बन गया!'))
      navigate(`/${user.role}/dashboard`)
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string }; detail?: string } } })?.response?.data?.error
          ?.message ||
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        t('Registration failed. Email may already exist.', 'पंजीकरण विफल रहा। यह ईमेल पहले से पंजीकृत हो सकता है।')
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-[80vh] bg-stone-50 dark:bg-stone-950 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg card p-8 space-y-6">
        <div className="text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300">
            <Icon name="sprout" className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-2xl font-bold text-stone-900 dark:text-stone-100">
            {t('Join KisanConnect', 'किसान कनेक्ट से जुड़ें')}
          </h1>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
            {t(
              'Create your farmer, buyer, or transport partner account.',
              'अपना किसान, खरीदार या ट्रांसपोर्ट पार्टनर खाता बनाएं।'
            )}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={t('Full Name', 'पूरा नाम')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Input
              label={t('Email Address', 'ईमेल पता')}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={t('Phone Number', 'फ़ोन नंबर')}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98..."
            />
            <div>
              <label className="label">{t('I am joining as', 'मेरी भूमिका')}</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'farmer' | 'consumer' | 'transport')}
                className="input"
              >
                <option value="farmer">{t('Farmer / Grower', 'किसान / उत्पादक')}</option>
                <option value="consumer">{t('Buyer / Consumer', 'खरीदार / ग्राहक')}</option>
                <option value="transport">{t('Transport Partner (GaadiConnect)', 'ट्रांसपोर्ट पार्टनर (गाड़ीकनेक्ट)')}</option>
              </select>
            </div>
          </div>

          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <Input
                label={t('PIN Code (optional auto-fill)', 'पिनकोड (ऑटो-फिल के लिए)')}
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="411001"
                maxLength={6}
              />
            </div>
            <Button type="button" variant="outline" loading={lookingUpPin} onClick={handleLookupPincode}>
              {t('Lookup', 'खोजें')}
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label={t('Village / Town', 'गांव / शहर')}
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              placeholder={t('e.g. Shirur', 'जैसे शिरूर')}
            />
            <Input
              label={t('District', 'जिला')}
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder={t('e.g. Pune', 'जैसे पुणे')}
            />
            <Input
              label={t('State', 'राज्य')}
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              placeholder={t('e.g. Maharashtra', 'जैसे महाराष्ट्र')}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">{t('Preferred Language', 'पसंदीदा भाषा')}</label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as 'hi' | 'en')}
                className="input"
              >
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="en">English</option>
              </select>
            </div>
            <Input
              label={t('Password (min 8 chars)', 'पासवर्ड (कम से कम 8 अक्षर)')}
              type="password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <Button type="submit" fullWidth loading={submitting}>
            {t('Create Account', 'खाता बनाएं')}
          </Button>
        </form>

        <p className="text-center text-sm text-stone-600 dark:text-stone-400">
          {t('Already have an account?', 'पहले से खाता है?')}{' '}
          <Link to="/login" className="font-semibold text-primary-700 dark:text-primary-400 hover:underline">
            {t('Sign in', 'लॉगिन करें')}
          </Link>
        </p>
      </div>
    </div>
  )
}
