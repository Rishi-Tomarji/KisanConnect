import { useState } from 'react'
import toast from 'react-hot-toast'
import { useLanguage } from '@/contexts/LanguageContext'

export function SpeakButton({ text, label }: { text: string; label?: string }) {
  const { lang, t } = useLanguage()
  const [speaking, setSpeaking] = useState(false)

  const handleSpeak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      toast.error(t('Speech output not supported in this browser', 'इस ब्राउज़र में बोलकर सुनाने की सुविधा उपलब्ध नहीं है'))
      return
    }
    window.speechSynthesis.cancel()
    if (speaking) {
      setSpeaking(false)
      return
    }
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'
    utter.rate = 0.95
    utter.onend = () => setSpeaking(false)
    utter.onerror = () => setSpeaking(false)
    setSpeaking(true)
    window.speechSynthesis.speak(utter)
  }

  return (
    <button
      type="button"
      onClick={handleSpeak}
      className="inline-flex items-center gap-1.5 rounded-xl border border-primary-200 bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-800 hover:bg-primary-100 transition"
    >
      <span aria-hidden="true">{speaking ? '⏹' : '🔊'}</span>
      <span>{label || (speaking ? t('Stop', 'रोकें') : t('Listen', 'सुनें'))}</span>
    </button>
  )
}

export function VoiceInputButton({ onTranscript }: { onTranscript: (text: string) => void }) {
  const { lang, t } = useLanguage()
  const [listening, setListening] = useState(false)

  const handleListen = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition

    if (!SpeechRec) {
      toast.error(t('Voice typing not supported in this browser', 'इस ब्राउज़र में बोलकर लिखने की सुविधा उपलब्ध नहीं है'))
      return
    }

    const recognition = new SpeechRec()
    recognition.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'
    recognition.interimResults = false
    recognition.onstart = () => setListening(true)
    recognition.onend = () => setListening(false)
    recognition.onerror = () => {
      setListening(false)
      toast.error(t('Could not capture voice', 'आवाज़ समझ नहीं आई'))
    }
    recognition.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const transcript = event.results?.[0]?.[0]?.transcript
      if (transcript) onTranscript(transcript)
    }
    recognition.start()
  }

  return (
    <button
      type="button"
      onClick={handleListen}
      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
        listening
          ? 'border-red-400 bg-red-50 text-red-700 animate-pulse'
          : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
      }`}
      title={t('Speak to type', 'बोलकर लिखें')}
    >
      <span aria-hidden="true">🎤</span>
      <span>{listening ? t('Listening...', 'सुन रहा है...') : t('Speak', 'बोलें')}</span>
    </button>
  )
}

interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  onstart: (() => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  start: () => void
}
