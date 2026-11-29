import { useEffect, useState } from 'react'
import { userApi } from '../api/backend'
import { ApiError } from '../api/client'
import { ErrorState } from '../components/ErrorState'

type ThemeId = 'indigo' | 'nature' | 'contrast'

const themes: Array<{ id: ThemeId; name: string; description: string }> = [
  { id: 'indigo', name: 'Calm Indigo', description: 'Soft blue and indigo with strong text contrast.' },
  { id: 'nature', name: 'Nature', description: 'Forest green and warm neutral surfaces.' },
  { id: 'contrast', name: 'High Contrast', description: 'Black, white and bright yellow for maximum clarity.' },
]

export function Settings() {
  const [theme, setTheme] = useState<ThemeId>(() => (localStorage.getItem('signbridge_theme') as ThemeId) || 'indigo')
  const [signLanguage, setSignLanguage] = useState('ISL')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    userApi.getPreferences()
      .then((preferences) => setSignLanguage(preferences.sign_language))
      .catch((caught) => setError(caught instanceof ApiError ? caught.message : 'Unable to load preferences.'))
  }, [])

  const saveTheme = async (nextTheme: ThemeId) => {
    setTheme(nextTheme)
    setStatus('')
    document.documentElement.dataset.theme = nextTheme
    localStorage.setItem('signbridge_theme', nextTheme)
    try {
      await userApi.updatePreferences({ theme: nextTheme, sign_language: signLanguage })
      setStatus('Theme preference saved.')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Theme saved locally, but could not sync to your account.')
    }
  }

  return (
    <div className="page">
      <div className="page-heading"><div><p className="eyebrow">Personalize</p><h1>Settings</h1></div></div>
      {error && <ErrorState message={error} />}
      {status && <div className="success-state" role="status">{status}</div>}
      <section className="settings-section">
        <h2>Appearance</h2>
        <div className="theme-grid" role="radiogroup" aria-label="Color theme">
          {themes.map((option) => (
            <button
              key={option.id}
              className={`theme-option ${theme === option.id ? 'selected' : ''}`}
              type="button"
              role="radio"
              aria-checked={theme === option.id}
              onClick={() => void saveTheme(option.id)}
            >
              <span className={`theme-swatch theme-${option.id}`} />
              <strong>{option.name}</strong>
              <small>{option.description}</small>
            </button>
          ))}
        </div>
      </section>
      <section className="settings-section">
        <h2>Sign language</h2>
        <p>Current preference: <strong>{signLanguage}</strong></p>
        {signLanguage !== 'ISL' && (
          <button
            className="button button-primary"
            type="button"
            onClick={async () => {
              try {
                await userApi.updatePreferences({ sign_language: 'ISL' })
                setSignLanguage('ISL')
                setStatus('Sign language preference updated to ISL.')
              } catch (caught) {
                setError(caught instanceof ApiError ? caught.message : 'Unable to update sign language.')
              }
            }}
          >
            Set to ISL
          </button>
        )}
      </section>
    </div>
  )
}
