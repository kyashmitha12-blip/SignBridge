import { useState, useEffect, type FormEvent } from 'react'
import { historyApi } from '../api/backend'
import { ApiError } from '../api/client'
import { ErrorState } from '../components/ErrorState'

export function Communication() {
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [speechRate, setSpeechRate] = useState(1.0)
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([])
  const [selectedVoice, setSelectedVoice] = useState<string>('')
  const [transcriptHistory, setTranscriptHistory] = useState<Array<{ sender: 'User' | 'Partner'; text: string; time: string }>>([])

  // Load available system TTS voices
  useEffect(() => {
    if ('speechSynthesis' in window) {
      const updateVoices = () => {
        const voices = window.speechSynthesis.getVoices()
        setAvailableVoices(voices)
        const indianVoice = voices.find(v => v.lang.includes('en-IN') || v.lang.includes('hi-IN'))
        if (indianVoice) {
          setSelectedVoice(indianVoice.name)
        } else if (voices.length > 0) {
          setSelectedVoice(voices[0].name)
        }
      }
      updateVoices()
      window.speechSynthesis.onvoiceschanged = updateVoices
    }
  }, [])

  // Text to Speech playback
  const speakText = (contentToSpeak: string) => {
    if (!('speechSynthesis' in window)) {
      setError('Text-to-speech is not supported in this browser.')
      return
    }
    window.speechSynthesis.cancel()

    const utterance = new SpeechSynthesisUtterance(contentToSpeak)
    utterance.rate = speechRate
    if (selectedVoice) {
      const voice = availableVoices.find(v => v.name === selectedVoice)
      if (voice) utterance.voice = voice
    }

    utterance.onstart = () => setIsSpeaking(true)
    utterance.onend = () => setIsSpeaking(false)
    utterance.onerror = () => setIsSpeaking(false)

    window.speechSynthesis.speak(utterance)
  }

  // Speech to Text (Microphone voice input)
  const toggleSpeechRecognition = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognition) {
      setError('Speech recognition (microphone) is not supported in this browser. Please use Chrome/Edge.')
      return
    }

    if (isListening) {
      setIsListening(false)
      return
    }

    try {
      const recognition = new SpeechRecognition()
      recognition.lang = 'en-IN'
      recognition.interimResults = false
      recognition.continuous = false

      recognition.onstart = () => {
        setIsListening(true)
        setError('')
      }

      recognition.onresult = (event: any) => {
        const spoken = event.results[0][0].transcript
        setText(prev => prev ? `${prev} ${spoken}` : spoken)
        setTranscriptHistory(prev => [
          ...prev,
          { sender: 'Partner', text: spoken, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
        ])
        setIsListening(false)
      }

      recognition.onerror = (event: any) => {
        setError(`Microphone error: ${event.error}`)
        setIsListening(false)
      }

      recognition.onend = () => {
        setIsListening(false)
      }

      recognition.start()
    } catch (err: any) {
      setError(err?.message || 'Unable to start speech recognition.')
      setIsListening(false)
    }
  }

  const saveHistory = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setStatus('')
    setSaving(true)
    try {
      await historyApi.create(text.trim(), 'speech_assistant')
      setStatus('Saved to translation history.')
      setTranscriptHistory(prev => [
        ...prev,
        { sender: 'User', text: text.trim(), time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
      ])
      setText('')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to save this text.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Assistive Audio & Text</p>
          <h1>Speech & Communication Studio</h1>
        </div>
      </div>

      <section className="workspace">
        <div className="workspace-panel">
          <h2>Two-Way Assistive Communicator</h2>
          <p>
            Enables seamless two-way dialogue between Deaf and hearing individuals using live Text-to-Speech (TTS)
            and speech-to-text dictation.
          </p>

          {error && <ErrorState message={error} />}
          {status && <div className="success-state" role="status">{status}</div>}

          <form className="form" onSubmit={saveHistory}>
            <label htmlFor="comm-message">
              Message
              <textarea
                id="comm-message"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type a message to speak aloud or record via microphone…"
                maxLength={10000}
                rows={5}
              />
            </label>

            <div className="comm-action-buttons">
              <button
                type="button"
                className="button button-primary"
                onClick={() => speakText(text)}
                disabled={!text.trim() || isSpeaking}
              >
                {isSpeaking ? '🔊 Speaking…' : '🔊 Speak Aloud (TTS)'}
              </button>

              <button
                type="button"
                className={`button ${isListening ? 'button-danger pulse' : 'button-outline'}`}
                onClick={toggleSpeechRecognition}
              >
                {isListening ? '🎙️ Listening to Partner…' : '🎙️ Listen (Speech to Text)'}
              </button>

              <button
                type="submit"
                className="button button-quiet"
                disabled={saving || !text.trim()}
              >
                {saving ? 'Saving…' : 'Save to History'}
              </button>
            </div>
          </form>

          {/* Dialogue Transcript */}
          {transcriptHistory.length > 0 && (
            <div className="transcript-box">
              <h3>Live Conversation Transcript</h3>
              <div className="chat-bubble-list">
                {transcriptHistory.map((item, index) => (
                  <div key={index} className={`chat-bubble ${item.sender === 'User' ? 'me' : 'partner'}`}>
                    <div className="bubble-header">
                      <strong>{item.sender === 'User' ? 'You' : 'Hearing Partner'}</strong>
                      <small>{item.time}</small>
                    </div>
                    <p>{item.text}</p>
                    <button
                      className="button-icon-tts"
                      title="Replay Audio"
                      onClick={() => speakText(item.text)}
                    >
                      🔊
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <aside className="workspace-aside">
          <h2>Audio Preferences</h2>
          <div className="pref-item">
            <label htmlFor="voice-select">Voice Model</label>
            <select
              id="voice-select"
              value={selectedVoice}
              onChange={(e) => setSelectedVoice(e.target.value)}
            >
              {availableVoices.map(v => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
              {availableVoices.length === 0 && (
                <option value="">Default System Voice</option>
              )}
            </select>
          </div>

          <div className="pref-item">
            <label htmlFor="rate-range">Speech Rate ({speechRate}x)</label>
            <input
              id="rate-range"
              type="range"
              min="0.5"
              max="1.5"
              step="0.1"
              value={speechRate}
              onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
            />
          </div>

          <h2>Quick Pre-recorded Phrases</h2>
          <div className="quick-phrases">
            {[
              "Namaste, nice to meet you.",
              "I communicate using Indian Sign Language.",
              "Please speak into the phone or write here.",
              "Thank you for your assistance."
            ].map((phrase, i) => (
              <button
                key={i}
                type="button"
                className="quick-phrase-button"
                onClick={() => { setText(phrase); speakText(phrase) }}
              >
                {phrase}
              </button>
            ))}
          </div>
        </aside>
      </section>
    </div>
  )
}
