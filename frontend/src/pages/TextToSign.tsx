import { useEffect, useState, useRef } from 'react'
import { islApi } from '../api/backend'
import { ApiError } from '../api/client'
import type { ISLSign } from '../api/types'
import { ErrorState } from '../components/ErrorState'

const CATEGORIES = ['All', 'Greetings', 'Emergency', 'Everyday', 'Alphabet', 'Numbers', 'Communication']
const ISLRTC_GREETINGS_VIDEO_URL = 'https://www.youtube.com/watch?v=5vHmvYA8Z6Q'

function getYouTubeEmbedUrl(videoUrl: string | null | undefined): string | null {
  if (!videoUrl) return null

  try {
    const url = new URL(videoUrl)
    const isYouTube = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(url.hostname)
    if (!isYouTube) return null

    const videoId = url.hostname === 'youtu.be'
      ? url.pathname.slice(1)
      : url.pathname.startsWith('/embed/') || url.pathname.startsWith('/shorts/')
        ? url.pathname.split('/')[2]
        : url.searchParams.get('v')

    return videoId && /^[\w-]+$/.test(videoId)
      ? `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`
      : null
  } catch {
    return null
  }
}

export function TextToSign() {
  const [signs, setSigns] = useState<ISLSign[]>([])
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeSign, setActiveSign] = useState<ISLSign | null>(null)
  const [inputText, setInputText] = useState('')
  const [sequence, setSequence] = useState<ISLSign[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0)
  const [isPlayingSequence, setIsPlayingSequence] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const videoRef = useRef<HTMLVideoElement>(null)
  const youtubeEmbedUrl = getYouTubeEmbedUrl(activeSign?.video_url)

  const loadSigns = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await islApi.listSigns(selectedCategory, searchQuery)
      setSigns(data)
      if (data.length > 0 && !activeSign) {
        setActiveSign(data[0])
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load ISL signs.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadSigns()
  }, [selectedCategory])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    void loadSigns()
  }

  // Parse text into a sequence of ISL signs
  const translateTextToSigns = () => {
    if (!inputText.trim()) return

    const words = inputText.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/)
    const matched: ISLSign[] = []

    for (const word of words) {
      // Find sign whose name or english translation matches the word
      const found = signs.find(
        s => s.sign_name.toLowerCase() === word ||
             s.english_translation.toLowerCase().includes(word)
      )
      if (found) {
        matched.push(found)
      } else {
        // Fallback to fingerspelling letters for the word
        for (const char of word) {
          const letterSign = signs.find(
            s => s.sign_name.toLowerCase() === `letter ${char}` ||
                 s.sign_name.toLowerCase() === `number ${char}`
          )
          if (letterSign) {
            matched.push(letterSign)
          }
        }
      }
    }

    if (matched.length > 0) {
      setSequence(matched)
      setCurrentIndex(0)
      setActiveSign(matched[0])
      setIsPlayingSequence(true)
    } else {
      alert(`No direct signs or fingerspelling matches found for "${inputText}". Try greetings, emergency words, or alphabet letters.`)
    }
  }

  const handleVideoEnded = () => {
    if (isPlayingSequence && sequence.length > 0) {
      if (currentIndex + 1 < sequence.length) {
        const nextIdx = currentIndex + 1
        setCurrentIndex(nextIdx)
        setActiveSign(sequence[nextIdx])
      } else {
        setIsPlayingSequence(false)
      }
    }
  }

  useEffect(() => {
    setVideoError(false)
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackSpeed
      videoRef.current.play().catch(() => {})
    }
  }, [activeSign, playbackSpeed])

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Visual Translation</p>
          <h1>Text to ISL Video Player</h1>
        </div>
      </div>

      {error && <ErrorState message={error} />}

      {/* Input bar to convert text to sign sequence */}
      <div className="text-translator-bar">
        <label htmlFor="translate-input">Type English words or phrases to convert into Indian Sign Language:</label>
        <div className="input-group">
          <input
            id="translate-input"
            type="text"
            placeholder="e.g. Namaste, Hello, Thank You, Water, Help, or any word to fingerspell"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
          />
          <button className="button button-primary" type="button" onClick={translateTextToSigns}>
            Translate to ISL
          </button>
        </div>
      </div>

      {/* Sequence Timeline if active */}
      {sequence.length > 0 && (
        <div className="sequence-timeline">
          <div className="timeline-header">
            <span>ISL Video Sequence ({currentIndex + 1} of {sequence.length})</span>
            <button className="button button-quiet" onClick={() => { setSequence([]); setIsPlayingSequence(false) }}>
              Clear Sequence
            </button>
          </div>
          <div className="sequence-chips">
            {sequence.map((s, idx) => (
              <button
                key={idx}
                className={`sequence-chip ${idx === currentIndex ? 'active' : ''}`}
                onClick={() => { setCurrentIndex(idx); setActiveSign(s) }}
              >
                {s.sign_name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="sign-player-grid">
        {/* Video Player */}
        <div className="player-card">
          <div className="video-container">
            {youtubeEmbedUrl ? (
              <iframe
                className="sign-video"
                src={youtubeEmbedUrl}
                title="Official ISLRTC lesson: greetings and salutations"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            ) : activeSign?.video_url && !videoError ? (
              <video
                key={activeSign.id}
                ref={videoRef}
                src={activeSign.video_url}
                controls
                playsInline
                autoPlay
                onEnded={handleVideoEnded}
                onError={() => setVideoError(true)}
                className="sign-video"
              />
            ) : (
              <div className="static-visual-sign">
                <div className="sign-avatar-icon">🤟</div>
                <h3>{activeSign?.sign_name}</h3>
                <p>Manual Gesture / Fingerspelling Reference</p>
                <div className="handshape-illustration">
                  <span>Sign Category: <strong>{activeSign?.category}</strong></span>
                </div>
                {videoError && (
                  <small style={{ display: 'block', marginTop: '8px', color: '#fca5a5' }}>
                    Note: Direct video file unavailable. Displaying verified manual ISL gesture specifications.
                  </small>
                )}
              </div>
            )}
          </div>
          {youtubeEmbedUrl && activeSign?.video_url === ISLRTC_GREETINGS_VIDEO_URL && activeSign.sign_name === 'Namaste' && (
            <p className="translation-sub">
              Official ISLRTC lesson: <a href={activeSign.video_url ?? undefined} target="_blank" rel="noreferrer">greetings and salutations</a>.
              This is a general lesson, not a Namaste-only clip.
            </p>
          )}

          {activeSign && (
            <div className="sign-meta-panel">
              <div className="sign-title-row">
                <h2>{activeSign.sign_name}</h2>
                <span className="badge badge-accent">{activeSign.difficulty}</span>
              </div>
              <p className="translation-sub">{activeSign.english_translation}</p>
              <div className="description-box">
                <strong>How to perform:</strong>
                <p>{activeSign.description}</p>
              </div>

              {/* Speed Controls */}
              {!youtubeEmbedUrl && (
                <div className="player-controls">
                  <span>Speed:</span>
                  {[0.5, 0.75, 1.0, 1.25].map(speed => (
                    <button
                      key={speed}
                      className={`button button-small ${playbackSpeed === speed ? 'button-primary' : 'button-outline'}`}
                      onClick={() => setPlaybackSpeed(speed)}
                    >
                      {speed}x
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ISL Dictionary Explorer */}
        <div className="dictionary-card">
          <h2>ISL Video Dictionary</h2>
          <form className="search-form" onSubmit={handleSearch}>
            <input
              type="search"
              placeholder="Search sign by name or meaning…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button className="button button-outline" type="submit">Search</button>
          </form>

          {/* Category Tabs */}
          <div className="category-tabs" role="tablist">
            {CATEGORIES.map(cat => (
              <button
                key={cat}
                role="tab"
                aria-selected={selectedCategory === cat}
                className={`category-tab ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="loading-state">Loading ISL library…</div>
          ) : (
            <div className="dictionary-list">
              {signs.map(sign => (
                <div
                  key={sign.id}
                  className={`dictionary-item ${activeSign?.id === sign.id ? 'active' : ''}`}
                  onClick={() => { setActiveSign(sign); setIsPlayingSequence(false) }}
                >
                  <div className="item-info">
                    <strong>{sign.sign_name}</strong>
                    <span>{sign.english_translation}</span>
                  </div>
                  <span className="item-tag">{sign.category}</span>
                </div>
              ))}
              {signs.length === 0 && (
                <p className="empty-message">No matching signs found in this category.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
