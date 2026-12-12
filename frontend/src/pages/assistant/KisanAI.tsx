import { useState } from 'react'
import toast from 'react-hot-toast'
import { PreviewPage } from '@/components/preview-page'
import { Badge, Button, Input } from '@/components/ui'
import { SpeakButton, VoiceInputButton } from '@/components/SpeechControls'
import { useLanguage } from '@/contexts/LanguageContext'
import { api } from '@/services/api'
import { compressImageFile } from '@/utils/imageCompression'

interface AiResponse {
  answer: string
  topic: string
  provider: string
  disclaimer: string
}

interface ImageGuidanceResponse {
  cropName: string
  isConfirmedDiagnosis: boolean
  confidenceNote: string
  possibleSymptoms: string[]
  recommendedNextSteps: string
}

export default function KisanAI() {
  const { lang, t } = useLanguage()
  const [question, setQuestion] = useState('')
  const [crop, setCrop] = useState('Onion')
  const [asking, setAsking] = useState(false)
  const [reply, setReply] = useState<AiResponse | null>(null)

  const [leafCrop, setLeafCrop] = useState('Tomato')
  const [leafPreview, setLeafPreview] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [imgGuidance, setImgGuidance] = useState<ImageGuidanceResponse | null>(null)

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!question.trim()) return
    setAsking(true)
    try {
      const res = await api.post<AiResponse>('/assistant/ask', {
        question: question.trim(),
        language: lang,
        crop,
      })
      setReply(res.data)
    } catch {
      toast.error(t('Could not fetch assistant response', 'सहायक से उत्तर प्राप्त नहीं हो सका'))
    } finally {
      setAsking(false)
    }
  }

  const handleLeafUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAnalyzing(true)
    try {
      const compressed = await compressImageFile(file, 900, 0.75)
      setLeafPreview(compressed)
      const res = await api.post<ImageGuidanceResponse>('/assistant/analyze-crop-image', {
        imageData: compressed,
        cropName: leafCrop,
        language: lang,
      })
      setImgGuidance(res.data)
    } catch {
      toast.error(t('Could not analyze crop image', 'तस्वीर की जांच नहीं हो सकी'))
    } finally {
      setAnalyzing(false)
    }
  }

  const quickPrompts = lang === 'hi'
    ? [
        'प्याज का मंडी भाव क्या है?',
        'नई फसल बेचने के लिए कैसे जोड़ें?',
        'गाड़ीकनेक्ट से किराया कैसे जुड़ता है?',
        'फसल सिंचाई और खाद की सही सलाह दें',
      ]
    : [
        'What is the latest Onion mandi price?',
        'How do I list a new crop with photos?',
        'How does GaadiConnect transport fare work?',
        'Give irrigation & harvest storage tips',
      ]

  return (
    <PreviewPage
      eyebrow={t('Kisan AI Assistant & Crop Visual Guide', 'किसान AI सहायक और फसल मार्गदर्शन')}
      title={t('Ask Farming, Mandi, Listing & Transport Questions in Hindi or English', 'खेती, मंडी भाव, लिस्टिंग और गाड़ी किराए से जुड़े सवाल पूछें')}
      description={t(
        'Voice-enabled assistant and preliminary crop leaf photo check. Always confirm disease or pesticide actions with your local Krishi Vigyan Kendra (KVK).',
        'आवाज़ से सवाल पूछें या फसल की पत्ती की फोटो अपलोड करें। रोग निदान के लिए नजदीकी कृषि विज्ञान केंद्र (KVK) से सत्यापन अवश्य करें।'
      )}
    >
      <div className="grid gap-8 lg:grid-cols-2">
        {/* Q&A Assistant */}
        <div className="card p-6 space-y-4">
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
            🤖 {t('Bilingual Kisan AI Helper', 'द्विभाषी किसान AI सहायक')}
          </h2>

          <div className="flex flex-wrap gap-2">
            {quickPrompts.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => setQuestion(qp)}
                className="rounded-full border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/50 px-3 py-1 text-xs text-stone-700 dark:text-stone-300 hover:border-primary-500"
              >
                {qp}
              </button>
            ))}
          </div>

          <form onSubmit={handleAsk} className="space-y-3">
            <Input
              label={t('Crop Context (Optional)', 'फसल (वैकल्पिक)')}
              value={crop}
              onChange={(e) => setCrop(e.target.value)}
            />
            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <Input
                  label={t('Your Question (Hindi or English)', 'आपका प्रश्न')}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={t('Ask about mandi rate, crop storage, irrigation...', 'मंडी भाव, सिंचाई, गाड़ी किराए के बारे में पूछें...')}
                  required
                />
              </div>
              <VoiceInputButton onTranscript={(spoken: string) => setQuestion(spoken)} />
            </div>
            <Button type="submit" fullWidth loading={asking}>
              {t('Ask Kisan AI', 'सवाल पूछें')}
            </Button>
          </form>

          {reply && (
            <div className="rounded-2xl bg-primary-50 dark:bg-emerald-950/40 border border-primary-200 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="info">{reply.provider}</Badge>
                <SpeakButton text={reply.answer} />
              </div>
              <p className="text-sm text-stone-900 dark:text-stone-100 leading-relaxed">{reply.answer}</p>
              <p className="text-[11px] text-amber-800 dark:text-amber-300">{reply.disclaimer}</p>
            </div>
          )}
        </div>

        {/* Crop Image Visual Guidance */}
        <div className="card p-6 space-y-4">
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
            🌿 {t('Crop Leaf Visual Guidance (Non-Diagnostic)', 'पत्ती की तस्वीर से प्रारंभिक मार्गदर्शन')}
          </h2>
          <p className="text-xs text-stone-600 dark:text-stone-400">
            {t(
              'Upload a clear photo of a crop or leaf for general symptom checklists. This is not a confirmed medical/agronomic diagnosis.',
              'सामान्य लक्षण देखने के लिए फसल या पत्ती की साफ तस्वीर अपलोड करें। यह पुष्ट रोग निदान नहीं है।'
            )}
          </p>

          <Input
            label={t('Crop Name', 'फसल का नाम')}
            value={leafCrop}
            onChange={(e) => setLeafCrop(e.target.value)}
          />
          <div>
            <label className="label">{t('Upload Leaf / Crop Photo', 'फसल या पत्ती की फोटो अपलोड करें')}</label>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleLeafUpload}
              disabled={analyzing}
              className="input py-2 text-xs"
            />
          </div>

          {leafPreview && (
            <img src={leafPreview} alt="Crop leaf preview" className="h-44 w-full object-cover rounded-xl border border-stone-200" />
          )}

          {imgGuidance && (
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 p-4 space-y-2 text-xs">
              <Badge variant="warning">{imgGuidance.confidenceNote}</Badge>
              <ul className="list-disc pl-5 space-y-1 text-stone-800 dark:text-stone-200">
                {imgGuidance.possibleSymptoms.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
              <p className="font-semibold text-stone-900 dark:text-stone-100 pt-1">{imgGuidance.recommendedNextSteps}</p>
            </div>
          )}
        </div>
      </div>
    </PreviewPage>
  )
}
