import { useState } from 'react'
import { historyApi } from '../api/backend'

interface EmergencyTile {
  id: string
  label: string
  category: 'Medical' | 'Police' | 'Fire' | 'Immediate'
  icon: string
  audioMessage: string
  subtext: string
  color: string
}

const EMERGENCY_TILES: EmergencyTile[] = [
  {
    id: 'med-ambulance',
    label: 'Call Ambulance (108/102)',
    category: 'Medical',
    icon: '🚑',
    audioMessage: 'Emergency! Please call an ambulance immediately! Medical assistance is urgently required.',
    subtext: 'Severe injury or critical medical event',
    color: '#dc2626'
  },
  {
    id: 'med-breathe',
    label: 'Cannot Breathe',
    category: 'Medical',
    icon: '🫁',
    audioMessage: 'Emergency! I am having severe difficulty breathing! Please help me get oxygen or call a doctor.',
    subtext: 'Respiratory emergency / choking',
    color: '#b91c1c'
  },
  {
    id: 'med-chest',
    label: 'Severe Chest Pain',
    category: 'Medical',
    icon: '❤️‍🩹',
    audioMessage: 'Emergency! I am experiencing severe chest pain and pressure. Please assist and call 108.',
    subtext: 'Suspected cardiac event',
    color: '#991b1b'
  },
  {
    id: 'police-danger',
    label: 'I Am in Danger / Call Police (112)',
    category: 'Police',
    icon: '👮',
    audioMessage: 'Emergency! I am in immediate danger! Please call the police right now on 112.',
    subtext: 'Safety threat, assault, or stalking',
    color: '#1d4ed8'
  },
  {
    id: 'police-lost',
    label: 'I Am Lost / Need Safe Assistance',
    category: 'Police',
    icon: '🧭',
    audioMessage: 'Excuse me, I am Deaf and I am lost. I need help finding police or station assistance.',
    subtext: 'Direction or transit aid',
    color: '#2563eb'
  },
  {
    id: 'fire-emergency',
    label: 'Fire Emergency (101)',
    category: 'Fire',
    icon: '🔥',
    audioMessage: 'Fire emergency! There is a fire! Evacuate immediately and call the fire department on 101!',
    subtext: 'Active blaze or smoke detected',
    color: '#ea580c'
  },
  {
    id: 'need-water',
    label: 'Need Drinking Water Immediately',
    category: 'Immediate',
    icon: '💧',
    audioMessage: 'I am extremely dehydrated and feel faint. Please give me clean drinking water.',
    subtext: 'Dehydration / heat exhaustion',
    color: '#0284c7'
  },
  {
    id: 'need-deaf-help',
    label: 'I Am Deaf — Please Communicate in Writing',
    category: 'Immediate',
    icon: '✍️',
    audioMessage: 'I am Deaf. Please write down what you are saying or type on this screen so I can understand you.',
    subtext: 'Communication accessibility request',
    color: '#4f46e5'
  }
]

export function EmergencyPhraseboard() {
  const [activeAlert, setActiveAlert] = useState<EmergencyTile | null>(null)
  const [sosActive, setSosActive] = useState(false)
  const [filterCategory, setFilterCategory] = useState<string>('All')

  const triggerEmergency = (tile: EmergencyTile) => {
    setActiveAlert(tile)

    // Trigger audible speech announcement
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(tile.audioMessage)
      utterance.rate = 0.95
      utterance.volume = 1.0
      window.speechSynthesis.speak(utterance)
    }

    // Record in history log
    void historyApi.create(`[EMERGENCY ALERT] ${tile.label}: ${tile.audioMessage}`, 'emergency_alert')
  }

  const triggerSOSBeacon = () => {
    setSosActive(prev => !prev)
    if (!sosActive && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const sosUtterance = new SpeechSynthesisUtterance('SOS! Emergency! A Deaf person urgently requires immediate assistance here!')
      sosUtterance.rate = 1.0
      sosUtterance.volume = 1.0
      window.speechSynthesis.speak(sosUtterance)
    }
  }

  const filteredTiles = filterCategory === 'All'
    ? EMERGENCY_TILES
    : EMERGENCY_TILES.filter(t => t.category === filterCategory)

  return (
    <div className={`page ${sosActive ? 'sos-strobe-bg' : ''}`}>
      <div className="page-heading">
        <div>
          <p className="eyebrow" style={{ color: '#ef4444' }}>Critical Assistance</p>
          <h1>Emergency Communication Board</h1>
        </div>
        <button
          className={`button ${sosActive ? 'button-danger pulse' : 'button-danger'}`}
          type="button"
          onClick={triggerSOSBeacon}
          style={{ fontSize: '1.1rem', fontWeight: 'bold' }}
        >
          {sosActive ? '🚨 STOP SOS BEACON' : '🚨 ACTIVATE SOS BEACON'}
        </button>
      </div>

      {/* Category selector */}
      <div className="category-tabs">
        {['All', 'Medical', 'Police', 'Fire', 'Immediate'].map(cat => (
          <button
            key={cat}
            className={`category-tab ${filterCategory === cat ? 'active' : ''}`}
            onClick={() => setFilterCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Emergency Tiles Grid */}
      <div className="emergency-grid">
        {filteredTiles.map(tile => (
          <button
            key={tile.id}
            className="emergency-card"
            style={{ borderLeftColor: tile.color }}
            onClick={() => triggerEmergency(tile)}
          >
            <span className="emergency-icon">{tile.icon}</span>
            <div className="emergency-content">
              <h2>{tile.label}</h2>
              <p>{tile.subtext}</p>
              <span className="emergency-badge" style={{ backgroundColor: tile.color }}>
                TAP TO BROADCAST ALOUD 🔊
              </span>
            </div>
          </button>
        ))}
      </div>

      {/* Full-Screen Visual Display for Responders */}
      {activeAlert && (
        <div className="emergency-modal-overlay" onClick={() => setActiveAlert(null)}>
          <div className="emergency-modal-content" onClick={(e) => e.stopPropagation()}>
            <span className="modal-icon">{activeAlert.icon}</span>
            <h1>{activeAlert.label}</h1>
            <p className="modal-audio-text">"{activeAlert.audioMessage}"</p>
            <div className="responder-notice">
              <strong>FIRST RESPONDER / BYSTANDER INSTRUCTION:</strong>
              <p>The person holding this phone is Deaf. Please read this screen, stay calm, and dial appropriate emergency services immediately.</p>
            </div>
            <div className="modal-actions">
              <button
                className="button button-primary button-large"
                onClick={() => {
                  if ('speechSynthesis' in window) {
                    const u = new SpeechSynthesisUtterance(activeAlert.audioMessage)
                    window.speechSynthesis.speak(u)
                  }
                }}
              >
                🔊 Replay Audio Broadcast
              </button>
              <button className="button button-outline button-large" onClick={() => setActiveAlert(null)}>
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
