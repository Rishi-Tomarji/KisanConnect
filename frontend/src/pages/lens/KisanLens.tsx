import { useRef, useState } from 'react'
import { createWorker } from 'tesseract.js'
import toast from 'react-hot-toast'
import { PreviewPage } from '@/components/preview-page'
import { Button } from '@/components/ui'
import { SpeakButton, VoiceInputButton } from '@/components/SpeechControls'
import { useLanguage } from '@/contexts/LanguageContext'
import { api } from '@/services/api'

const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export default function KisanLens() {
  const { lang, t } = useLanguage()
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const [cameraActive, setCameraActive] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [ocrProgress, setOcrProgress] = useState(0)
  const [processing, setProcessing] = useState(false)
  const [extractedText, setExtractedText] = useState('')
  const [translatedText, setTranslatedText] = useState('')
  const [targetLang, setTargetLang] = useState<'hi' | 'en'>(lang === 'hi' ? 'hi' : 'en')
  const [preservedTokens, setPreservedTokens] = useState<string[]>([])
  const [cameraError, setCameraError] = useState('')

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setCameraActive(false)
  }

  const startCamera = async () => {
    setCameraError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(t('Camera is not available in this browser. Please upload a photo instead.', 'इस ब्राउज़र में कैमरा उपलब्ध नहीं है। कृपया फोटो अपलोड करें।'))
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      })
      streamRef.current = stream
      setCameraActive(true)
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }
      }, 50)
    } catch {
      setCameraError(
        t(
          'Camera permission was denied or unavailable. Please allow camera access or upload an image file.',
          'कैमरा अनुमति नहीं मिली। कृपया ब्राउज़र में अनुमति दें या फोटो अपलोड करें।'
        )
      )
    }
  }

  const runOcrAndTranslate = async (imageSource: string) => {
    setProcessing(true)
    setOcrProgress(0)
    try {
      const worker = await createWorker('eng', 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            setOcrProgress(Math.round((m.progress || 0) * 100))
          }
        },
      })
      const {
        data: { text },
      } = await worker.recognize(imageSource)
      await worker.terminate()

      const cleaned = text.trim()
      if (!cleaned) {
        toast.error(t('No readable text detected in this image.', 'इस तस्वीर में कोई स्पष्ट टेक्स्ट नहीं मिला।'))
        setProcessing(false)
        return
      }
      setExtractedText(cleaned)
      await translateGivenText(cleaned, targetLang)
    } catch {
      toast.error(t('OCR failed on this image. Try a clearer photo or type/speak text below.', 'तस्वीर पढ़ने में समस्या हुई। साफ फोटो डालें या नीचे टेक्स्ट लिखें।'))
    } finally {
      setProcessing(false)
    }
  }

  const translateGivenText = async (textToTranslate: string, nextLang: 'hi' | 'en') => {
    if (!textToTranslate.trim()) return
    try {
      const res = await api.post<{
        translatedText: string
        preservedTokens: string[]
      }>('/translate', {
        text: textToTranslate,
        targetLanguage: nextLang,
      })
      setTranslatedText(res.data.translatedText)
      setPreservedTokens(res.data.preservedTokens || [])
    } catch {
      toast.error(t('Translation service failed', 'अनुवाद सेवा उपलब्ध नहीं है'))
    }
  }

  const handleCapture = () => {
    if (!videoRef.current) return
    const canvas = document.createElement('canvas')
    canvas.width = videoRef.current.videoWidth || 640
    canvas.height = videoRef.current.videoHeight || 480
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
    stopCamera()
    setPreviewUrl(dataUrl)
    void runOcrAndTranslate(dataUrl)
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error(t('Please upload a valid image file (JPG/PNG/WebP).', 'कृपया केवल फोटो फाइल (JPG/PNG) अपलोड करें।'))
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error(t('Image is larger than 5 MB limit.', 'फोटो 5 MB से बड़ी नहीं होनी चाहिए।'))
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = String(reader.result || '')
      setPreviewUrl(dataUrl)
      void runOcrAndTranslate(dataUrl)
    }
    reader.readAsDataURL(file)
  }

  const handleCopy = async () => {
    if (!translatedText) return
    await navigator.clipboard.writeText(translatedText)
    toast.success(t('Translation copied!', 'अनुवाद कॉपी हो गया!'))
  }

  return (
    <PreviewPage
      eyebrow={t('Kisan Lens · OCR Translator', 'अनुवाद लेंस · Kisan Lens')}
      title={t('Scan & Translate Labels, Receipts, or Signboards', 'खाद, मंडी रसीद या बोर्ड की फोटो खींचकर अनुवाद करें')}
      description={t(
        'Extract text on-device and translate between Hindi and English while keeping all prices, dates, and quantities exact.',
        'तस्वीर से टेक्स्ट पढ़कर हिंदी या अंग्रेजी में बदलें — सभी दाम, मात्रा और तारीखें बिल्कुल सटीक रहेंगी।'
      )}
    >
      <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-900 space-y-1">
        <p className="font-bold">
          {t('Privacy & Feature Notice', 'गोपनीयता और उपयोग सूचना')}:
        </p>
        <p>
          {t(
            'OCR runs locally in your browser; photos are not uploaded to external third parties. Max image size: 5 MB. Note: Kisan Lens is for text translation only and does not perform crop disease detection.',
            'फोटो आपके ब्राउज़र में ही पढ़ी जाती है। अधिकतम साइज: 5 MB। ध्यान दें: यह केवल टेक्स्ट अनुवाद के लिए है, फसल रोग जांच के लिए नहीं।'
          )}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6 space-y-4">
          <h2 className="text-lg font-bold text-stone-900">
            {t('1. Capture or Upload Photo', '1. कैमरा चलाएं या फोटो चुनें')}
          </h2>

          <div className="flex flex-wrap gap-3">
            {!cameraActive ? (
              <Button type="button" onClick={startCamera}>
                📷 {t('Open Camera', 'कैमरा खोलें')}
              </Button>
            ) : (
              <>
                <Button type="button" variant="secondary" onClick={handleCapture}>
                  📸 {t('Capture & Read', 'फोटो खींचें')}
                </Button>
                <Button type="button" variant="outline" onClick={stopCamera}>
                  {t('Stop Camera', 'कैमरा बंद करें')}
                </Button>
              </>
            )}

            <label className="btn-outline cursor-pointer">
              📁 {t('Upload Photo (max 5 MB)', 'फोटो अपलोड करें (5 MB तक)')}
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileUpload} />
            </label>
          </div>

          {cameraError && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-700">
              {cameraError}
            </div>
          )}

          {cameraActive && (
            <video ref={videoRef} autoPlay playsInline className="w-full rounded-xl bg-black max-h-72 object-cover" />
          )}

          {previewUrl && !cameraActive && (
            <img src={previewUrl} alt="Captured label" className="w-full rounded-xl border border-stone-200 max-h-64 object-contain bg-stone-50" />
          )}

          {processing && (
            <div className="rounded-xl bg-primary-50 p-3 text-sm text-primary-900 font-medium">
              {t(`Reading text from image... ${ocrProgress}%`, `फोटो से टेक्स्ट पढ़ा जा रहा है... ${ocrProgress}%`)}
            </div>
          )}

          <div className="border-t border-stone-200 pt-4 space-y-2">
            <div className="flex items-center justify-between">
              <label className="label mb-0">{t('Or Type / Speak Text Directly', 'या सीधे लिखें / बोलें')}</label>
              <VoiceInputButton
                onTranscript={(text) => {
                  setExtractedText(text)
                  void translateGivenText(text, targetLang)
                }}
              />
            </div>
            <textarea
              rows={4}
              value={extractedText}
              onChange={(e) => setExtractedText(e.target.value)}
              placeholder={t(
                'Example: Red onion 10 quintal at ₹1,650 on 2026-12-12',
                'उदाहरण: Red onion 10 quintal at ₹1,650 on 2026-12-12'
              )}
              className="input"
            />
            <div className="flex flex-wrap gap-2">
              <select
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value as 'hi' | 'en')}
                className="input w-auto"
              >
                <option value="hi">{t('Translate to Hindi', 'हिंदी में बदलें')}</option>
                <option value="en">{t('Translate to English', 'English में बदलें')}</option>
              </select>
              <Button type="button" onClick={() => translateGivenText(extractedText, targetLang)}>
                {t('Translate Now', 'अनुवाद करें')}
              </Button>
            </div>
          </div>
        </div>

        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-stone-900">
              {t('2. Original & Translated Text', '2. मूल और अनुवादित टेक्स्ट')}
            </h2>
            {translatedText && <SpeakButton text={translatedText} />}
          </div>

          <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 space-y-1">
            <p className="text-xs font-bold uppercase text-stone-500">{t('Original Text', 'मूल टेक्स्ट')}</p>
            <p className="text-sm text-stone-800 whitespace-pre-wrap min-h-[4rem]">
              {extractedText || t('No text scanned yet.', 'अभी कोई टेक्स्ट नहीं है।')}
            </p>
          </div>

          <div className="rounded-xl bg-primary-50 border border-primary-200 p-4 space-y-2">
            <p className="text-xs font-bold uppercase text-primary-800">{t('Translated Output', 'अनुवाद')}</p>
            <p className="text-base font-medium text-stone-900 whitespace-pre-wrap min-h-[5rem]">
              {translatedText || t('Translation will appear here.', 'अनुवाद यहाँ दिखेगा।')}
            </p>
          </div>

          {preservedTokens.length > 0 && (
            <div className="text-xs text-stone-600">
              <span className="font-semibold">{t('Locked Numbers / Prices / Dates:', 'सुरक्षित अंक / दाम / तारीखें:')}</span>{' '}
              {preservedTokens.join(' · ')}
            </div>
          )}

          <div className="flex gap-3">
            <Button type="button" variant="outline" onClick={handleCopy} disabled={!translatedText}>
              📋 {t('Copy Translation', 'कॉपी करें')}
            </Button>
          </div>
        </div>
      </div>
    </PreviewPage>
  )
}
