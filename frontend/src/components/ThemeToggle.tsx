import { Monitor, Moon, Sun } from 'lucide-react'
import { ThemePreference, useTheme } from '@/contexts/ThemeContext'
import { useLanguage } from '@/contexts/LanguageContext'

const OPTIONS: { value: ThemePreference; labelEn: string; labelHi: string; Icon: typeof Sun }[] = [
  { value: 'light', labelEn: 'Light', labelHi: 'लाइट', Icon: Sun },
  { value: 'dark', labelEn: 'Dark', labelHi: 'डार्क', Icon: Moon },
  { value: 'system', labelEn: 'System', labelHi: 'सिस्टम', Icon: Monitor },
]

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const { t } = useLanguage()

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault()
      setTheme(OPTIONS[(idx + 1) % OPTIONS.length].value)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault()
      setTheme(OPTIONS[(idx - 1 + OPTIONS.length) % OPTIONS.length].value)
    }
  }

  return (
    <div
      role="radiogroup"
      aria-label={t('Color theme', 'रंग थीम चुनें')}
      className="inline-flex items-center rounded-xl border border-stone-200 dark:border-emerald-900/60 bg-stone-100 dark:bg-[#131e17] p-0.5"
    >
      {OPTIONS.map((opt, idx) => {
        const active = theme === opt.value
        const label = t(opt.labelEn, opt.labelHi)
        const IconComp = opt.Icon
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => setTheme(opt.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
              active
                ? 'bg-white dark:bg-primary-700 text-primary-800 dark:text-white shadow-sm'
                : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <IconComp className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">{label}</span>
          </button>
        )
      })}
    </div>
  )
}
