import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useAuth } from '@/contexts/AuthContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { Button, Input } from '@/components/ui'
import { Icon } from '@/components/icon'
import { api } from '@/services/api'

interface DemoPerson {
  id: string
  name: string
  nameHi?: string
  email: string
  role: 'farmer' | 'consumer' | 'transport' | 'admin'
  village?: string
  district?: string
  demoLabel?: string
}

export default function Login() {
  const { login, demoLogin } = useAuth()
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [email, setEmail] = useState('farmer@kisanconnect.in')
  const [password, setPassword] = useState('demo123')
  const [submitting, setSubmitting] = useState(false)

  const { data: capabilities } = useQuery<{
    demoLoginEnabled: boolean
    databaseBackend: string
    environment: string
  }>({
    queryKey: ['auth-capabilities'],
    queryFn: async () => {
      const res = await api.get<{ demoLoginEnabled: boolean; databaseBackend: string; environment: string }>(
        '/auth/capabilities'
      )
      return res.data
    },
  })

  const showDemoQuickLogin = capabilities?.demoLoginEnabled ?? true

  const { data: directory } = useQuery<{ farmers: DemoPerson[]; buyers: DemoPerson[]; others: DemoPerson[] }>({
    queryKey: ['demo-directory'],
    enabled: showDemoQuickLogin,
    queryFn: async () => {
      const res = await api.get<{ farmers: DemoPerson[]; buyers: DemoPerson[]; others: DemoPerson[] }>('/auth/demo-directory')
      return res.data
    },
  })

  const redirectForRole = (role: string) => {
    if (role === 'farmer') return '/farmer/dashboard'
    if (role === 'consumer') return '/consumer/dashboard'
    if (role === 'transport') return '/transport/dashboard'
    if (role === 'admin') return '/admin/dashboard'
    return '/'
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const user = await login(email, password)
      toast.success(t(`Welcome back, ${user.name}!`, `स्वागत है, ${user.name}!`))
      navigate(redirectForRole(user.role))
    } catch {
      toast.error(t('Invalid credentials.', 'गलत ईमेल या पासवर्ड।'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleDemo = async (role: 'farmer' | 'consumer' | 'transport' | 'admin', userId?: string) => {
    setSubmitting(true)
    try {
      const user = await demoLogin(role, userId)
      toast.success(t(`Signed in as ${user.name}`, `${user.name} के रूप में लॉगिन सफल`))
      navigate(redirectForRole(user.role))
    } catch {
      toast.error(t('Demo login failed', 'डेमो लॉगिन विफल रहा'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-[80vh] bg-stone-50 dark:bg-stone-950 py-10 px-4">
      <div
        className={`container mx-auto ${
          showDemoQuickLogin ? 'max-w-4xl grid gap-8 lg:grid-cols-[1fr_1.2fr]' : 'max-w-md'
        }`}
      >
        <div className="card p-7 space-y-5 h-fit">
          <div className="text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300">
              <Icon name="sprout" className="h-6 w-6" />
            </span>
            <h1 className="mt-3 text-2xl font-bold text-stone-900 dark:text-stone-100">
              {t('Sign in to KisanConnect', 'किसान कनेक्ट में लॉगिन करें')}
            </h1>
            {capabilities && (
              <p className="mt-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                {capabilities.databaseBackend === 'postgresql'
                  ? t('Connected to PostgreSQL Database', 'PostgreSQL डेटाबेस से जुड़ा है')
                  : t('Demo / Local Store Mode', 'डेमो / लोकल स्टोर मोड')}
              </p>
            )}
            {showDemoQuickLogin && (
              <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
                {t('Demo password:', 'डेमो पासवर्ड:')} <code>demo123</code>
              </p>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input label={t('Email address', 'ईमेल')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <Input label={t('Password', 'पासवर्ड')} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <Button type="submit" fullWidth loading={submitting}>{t('Sign In', 'लॉगिन करें')}</Button>
          </form>

          {showDemoQuickLogin && (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-stone-200 dark:border-stone-700">
              <Button variant="outline" size="sm" onClick={() => handleDemo('transport', 'seed-transport-suresh')}>🚛 Transport Demo</Button>
              <Button variant="outline" size="sm" onClick={() => handleDemo('admin', 'seed-admin-ananya')}>🛡️ Admin Demo</Button>
            </div>
          )}

          <p className="text-center text-sm text-stone-600 dark:text-stone-400">
            {t('New here?', 'नए उपयोगकर्ता हैं?')}{' '}
            <Link to="/register" className="font-semibold text-primary-700 dark:text-primary-400 hover:underline">{t('Create account', 'नया खाता बनाएं')}</Link>
          </p>
        </div>

        {showDemoQuickLogin && (
          <div className="card p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-stone-900">{t('Quick Demo Profiles (Fictional Village Data)', 'त्वरित डेमो खाते (काल्पनिक ग्राम डेटा)')}</h2>
            <p className="text-xs text-stone-500">{t('Clearly labelled demo accounts — not real verified persons.', 'ये केवल डेमो प्रोफ़ाइल हैं।')}</p>
          </div>

          {Array.isArray(directory?.farmers) && Array.isArray(directory?.buyers) && (
            <>
              <div>
                <p className="text-xs font-bold uppercase text-primary-800 mb-2">🌾 {t(`Farmers (${directory.farmers.length})`, `किसान (${directory.farmers.length})`)}</p>
                <div className="grid grid-cols-2 gap-2">
                  {directory.farmers.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => handleDemo('farmer', f.id)}
                      className="rounded-xl border border-stone-200 p-2.5 text-left hover:border-primary-600 bg-stone-50"
                    >
                      <p className="text-xs font-bold text-stone-900">{f.name} ({f.nameHi})</p>
                      <p className="text-[11px] text-stone-500 truncate">{f.village}, {f.district}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-bold uppercase text-blue-800 mb-2">🛒 {t('Buyers (10)', 'खरीदार (10)')}</p>
                <div className="grid grid-cols-2 gap-2">
                  {directory.buyers.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => handleDemo('consumer', b.id)}
                      className="rounded-xl border border-stone-200 p-2.5 text-left hover:border-blue-600 bg-stone-50"
                    >
                      <p className="text-xs font-bold text-stone-900">{b.name} ({b.nameHi})</p>
                      <p className="text-[11px] text-stone-500 truncate">{b.village}</p>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
        )}
      </div>
    </div>
  )
}
