import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { PreviewPage } from '@/components/preview-page'
import { SpeakButton } from '@/components/SpeechControls'
import { useLanguage } from '@/contexts/LanguageContext'
import { api } from '@/services/api'

interface WeatherResponse {
  location: string
  source: string
  isCached: boolean
  fetchedAt: string | null
  notice?: string
  current: {
    temperatureC: number
    humidityPercent: number
    windKmh: number
    precipitationMm: number
  } | null
  daily: { date: string; tempMaxC: number; tempMinC: number; rainMm: number }[]
  advisories: {
    severity: string
    titleEn: string
    titleHi: string
    adviceEn: string
    adviceHi: string
  }[]
}

export default function WeatherAlerts() {
  const { lang, t } = useLanguage()
  const [district, setDistrict] = useState('Nashik')
  const [crop, setCrop] = useState('Onion')

  const { data: weather } = useQuery<WeatherResponse>({
    queryKey: ['weather', district, crop],
    queryFn: async () => {
      const res = await api.get<WeatherResponse>('/weather', { district, crop })
      return res.data
    },
  })

  const hindiSpeech = weather?.advisories
    .map((a) => `${a.titleHi}. ${a.adviceHi}`)
    .join(' ') || ''

  return (
    <PreviewPage
      eyebrow={t('Weather & Crop Advisories', 'मौसम और फसल सलाह')}
      title={t('Local Weather, Rain/Heat Alerts & Harvest Reminders', 'स्थानीय मौसम, बारिश/लू चेतावनी और फसल सलाह')}
      description={t(
        'Powered by Open-Meteo with explicit update timestamp and location; never fabricates forecasts when offline.',
        'Open-Meteo से प्राप्त ताजा मौसम जानकारी व हिंदी सलाह — ऑफलाइन होने पर स्पष्ट सूचना दिखती है।'
      )}
    >
      <div className="card p-4 mb-6 grid gap-4 sm:grid-cols-2 max-w-xl">
        <div>
          <label className="label">{t('Select District', 'जिला चुनें')}</label>
          <select value={district} onChange={(e) => setDistrict(e.target.value)} className="input">
            {['Nashik', 'Pune', 'Kolar', 'Sehore', 'Agra', 'Sangli', 'Ratnagiri'].map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">{t('Primary Crop', 'मुख्य फसल')}</label>
          <select value={crop} onChange={(e) => setCrop(e.target.value)} className="input">
            {['Onion', 'Tomato', 'Wheat', 'Soybean', 'Potato', 'Turmeric', 'Mango'].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {weather && (
        <div className="space-y-6">
          <div className="card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-stone-900">{weather.location}</h2>
                <p className="text-xs text-stone-500">
                  {weather.source} · {weather.fetchedAt ? `${t('Updated:', 'अपडेट:')} ${weather.fetchedAt.slice(0, 16).replace('T', ' ')} UTC` : t('Offline', 'ऑफलाइन')}
                </p>
              </div>
              {hindiSpeech && <SpeakButton text={hindiSpeech} />}
            </div>

            {weather.notice && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                {weather.notice}
              </div>
            )}

            {weather.current && (
              <div className="grid gap-4 sm:grid-cols-4">
                <div className="rounded-xl bg-primary-50 p-4">
                  <p className="text-xs text-stone-600">{t('Temperature', 'तापमान')}</p>
                  <p className="text-2xl font-bold text-primary-900">{weather.current.temperatureC}°C</p>
                </div>
                <div className="rounded-xl bg-stone-50 p-4">
                  <p className="text-xs text-stone-600">{t('Humidity', 'नमी')}</p>
                  <p className="text-2xl font-bold text-stone-900">{weather.current.humidityPercent}%</p>
                </div>
                <div className="rounded-xl bg-stone-50 p-4">
                  <p className="text-xs text-stone-600">{t('Wind Speed', 'हवा की गति')}</p>
                  <p className="text-2xl font-bold text-stone-900">{weather.current.windKmh} km/h</p>
                </div>
                <div className="rounded-xl bg-stone-50 p-4">
                  <p className="text-xs text-stone-600">{t('Rainfall', 'बारिश')}</p>
                  <p className="text-2xl font-bold text-stone-900">{weather.current.precipitationMm} mm</p>
                </div>
              </div>
            )}

            {weather.daily.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-3 pt-2">
                {weather.daily.map((d) => (
                  <div key={d.date} className="rounded-xl border border-stone-200 p-3 text-sm">
                    <p className="font-semibold text-stone-900">{d.date}</p>
                    <p className="text-xs text-stone-600 mt-1">
                      {t('Max/Min:', 'अधिकतम/न्यूनतम:')} {d.tempMaxC}°C / {d.tempMinC}°C
                    </p>
                    <p className="text-xs text-blue-700 mt-0.5">{t('Rain:', 'बारिश:')} {d.rainMm} mm</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {weather.advisories.map((adv, idx) => (
              <div
                key={idx}
                className={`card p-5 border-l-4 ${
                  adv.severity === 'warning' ? 'border-l-amber-500 bg-amber-50/40' : 'border-l-primary-600'
                }`}
              >
                <h3 className="font-bold text-stone-900">
                  {lang === 'hi' ? adv.titleHi : adv.titleEn}
                </h3>
                <p className="text-sm text-stone-700 mt-1">
                  {lang === 'hi' ? adv.adviceHi : adv.adviceEn}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </PreviewPage>
  )
}
