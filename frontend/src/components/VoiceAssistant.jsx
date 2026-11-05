import { useState, useRef, useEffect, useCallback } from 'react'
import { Mic, MicOff, Volume2, VolumeX, X, Sparkles } from 'lucide-react'

// Language codes for speech recognition
const LANG_CODES = {
  en: 'en-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  hi: 'hi-IN',
}

// TTS voice selection per language
function getBestVoice(lang, voices) {
  const code = LANG_CODES[lang] || 'en-IN'
  // Try exact match first
  let voice = voices.find(v => v.lang === code)
  // Then prefix match
  if (!voice) voice = voices.find(v => v.lang.startsWith(code.split('-')[0]))
  // Fallback to English
  if (!voice) voice = voices.find(v => v.lang.startsWith('en'))
  return voice || null
}

export default function VoiceAssistant({ lang = 'en', onTranscript, disabled = false }) {
  const [listening, setListening]       = useState(false)
  const [speaking, setSpeaking]         = useState(false)
  const [ttsEnabled, setTtsEnabled]     = useState(true)
  const [supported]                     = useState(() =>
    ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) &&
    'speechSynthesis' in window
  )
  const [transcript, setTranscript]     = useState('')
  const [interimText, setInterimText]   = useState('')
  const recognitionRef                  = useRef(null)
  const synthRef                        = useRef(window.speechSynthesis)

  // Stop TTS when unmounting
  useEffect(() => {
    return () => {
      synthRef.current?.cancel()
      recognitionRef.current?.stop()
    }
  }, [])

  // Stop listening when lang changes
  useEffect(() => {
    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
    }
  }, [lang])

  const startListening = useCallback(() => {
    if (!supported || disabled) return
    // Stop any ongoing TTS
    synthRef.current?.cancel()
    setSpeaking(false)

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    const rec = new SpeechRecognition()
    rec.lang             = LANG_CODES[lang] || 'en-IN'
    rec.interimResults   = true
    rec.maxAlternatives  = 1
    rec.continuous       = false

    rec.onstart = () => setListening(true)

    rec.onresult = (e) => {
      let interim = ''
      let final   = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript
        if (e.results[i].isFinal) final += t
        else interim += t
      }
      setInterimText(interim)
      if (final) {
        setTranscript(final)
        setInterimText('')
        onTranscript?.(final)
      }
    }

    rec.onerror = (e) => {
      console.warn('[STT error]', e.error)
      setListening(false)
      setInterimText('')
    }

    rec.onend = () => {
      setListening(false)
      setInterimText('')
    }

    rec.start()
    recognitionRef.current = rec
  }, [supported, disabled, lang, onTranscript])

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop()
    setListening(false)
    setInterimText('')
  }, [])

  const toggleListening = () => {
    if (listening) stopListening()
    else startListening()
  }

  // Public TTS function — call this to speak AI responses
  const speak = useCallback((text) => {
    if (!ttsEnabled || !('speechSynthesis' in window)) return
    synthRef.current.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang  = LANG_CODES[lang] || 'en-IN'
    utterance.rate  = 0.9
    utterance.pitch = 1.0

    const voices = synthRef.current.getVoices()
    const voice  = getBestVoice(lang, voices)
    if (voice) utterance.voice = voice

    utterance.onstart = () => setSpeaking(true)
    utterance.onend   = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    synthRef.current.speak(utterance)
  }, [lang, ttsEnabled])

  const stopSpeaking = () => {
    synthRef.current?.cancel()
    setSpeaking(false)
  }

  if (!supported) return null

  return (
    <div className="flex items-center gap-1.5">
      {/* TTS toggle */}
      <button
        onClick={() => { setTtsEnabled(v => !v); if (speaking) stopSpeaking() }}
        title={ttsEnabled ? 'Disable voice response' : 'Enable voice response'}
        className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all cursor-pointer
          ${ttsEnabled ? 'text-blue-400 bg-blue-500/10 hover:bg-blue-500/20' : 'text-slate-600 bg-white/5 hover:text-slate-400'}`}
      >
        {ttsEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
      </button>

      {/* Stop speaking */}
      {speaking && (
        <button
          onClick={stopSpeaking}
          className="w-7 h-7 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-400 hover:bg-blue-500/20 transition-all cursor-pointer glow-pulse"
          title="Stop speaking"
        >
          <X size={12} />
        </button>
      )}

      {/* Mic button */}
      <button
        onClick={toggleListening}
        disabled={disabled}
        title={listening ? 'Stop listening' : 'Voice input'}
        className={`relative flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center transition-all cursor-pointer
          ${listening
            ? 'bg-red-500/20 text-red-400 voice-ripple'
            : 'text-slate-500 hover:text-purple-400 bg-white/5 hover:bg-purple-500/10'
          } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
      >
        {listening ? <MicOff size={15} /> : <Mic size={15} />}
      </button>

      {/* Interim transcript bubble */}
      {(listening || interimText) && (
        <div className="absolute bottom-full left-0 right-0 mb-2 mx-4 fade-in-down pointer-events-none">
          <div className="bg-[#0D1117] border border-red-400/30 rounded-xl px-3 py-2 flex items-center gap-2 shadow-lg">
            <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse flex-shrink-0" />
            <span className="text-xs text-slate-300 flex-1 truncate">
              {interimText || 'Listening… speak now'}
            </span>
            <Sparkles size={10} className="text-purple-400 flex-shrink-0" />
          </div>
        </div>
      )}
    </div>
  )
}

// Export speak utility for parent components to use
export function useTTS(lang = 'en') {
  const ttsEnabled = useRef(true)

  const speak = useCallback((text) => {
    if (!ttsEnabled.current || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance  = new SpeechSynthesisUtterance(text)
    const codes      = { en: 'en-IN', te: 'te-IN', kn: 'kn-IN', hi: 'hi-IN' }
    utterance.lang   = codes[lang] || 'en-IN'
    utterance.rate   = 0.9
    utterance.pitch  = 1.0
    window.speechSynthesis.speak(utterance)
  }, [lang])

  const stop = useCallback(() => {
    window.speechSynthesis?.cancel()
  }, [])

  return { speak, stop, setEnabled: (v) => { ttsEnabled.current = v } }
}
