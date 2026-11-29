import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { islApi } from '../api/backend'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import type { AnalyticsSummary } from '../api/types'
import { ErrorState } from '../components/ErrorState'

export function Dashboard() {
  const { user } = useAuth()
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    islApi.getAnalytics()
      .then((data) => setAnalytics(data))
      .catch((caught) => setError(caught instanceof ApiError ? caught.message : 'Unable to load dashboard data.'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1>Welcome, {user?.full_name || 'Signer'}</h1>
        </div>
        <div className="streak-badge">
          <span className="flame">🔥</span>
          <span>{analytics?.streak_days || 1} Day Streak</span>
        </div>
      </div>

      {error && <ErrorState message={error} />}

      {loading ? (
        <div className="page-loading" role="status">Loading your workspace…</div>
      ) : (
        <>
          {/* Key Analytics Metrics */}
          <div className="metric-grid">
            <Link className="metric-card" to="/text-to-sign">
              <span>ISL Dictionary Signs</span>
              <strong>{analytics?.total_signs || 0}</strong>
            </Link>
            <Link className="metric-card" to="/learn">
              <span>Completed Lessons</span>
              <strong>{analytics?.completed_lessons || 0}</strong>
            </Link>
            <Link className="metric-card" to="/learn">
              <span>Average Quiz Score</span>
              <strong>{analytics?.average_quiz_score ? `${analytics.average_quiz_score}%` : 'No attempts'}</strong>
            </Link>
            <Link className="metric-card" to="/phrasebook">
              <span>Personal Phrases</span>
              <strong>{analytics?.total_saved_phrases || 0}</strong>
            </Link>
          </div>

          {/* Quick Access Launchpad */}
          <div className="launchpad-section">
            <h2>Core Features</h2>
            <div className="launchpad-grid">
              <Link className="launchpad-card" to="/translator">
                <span className="card-icon">👁️</span>
                <div className="card-body">
                  <h3>Real-Time Translator</h3>
                  <p>Live webcam hand landmark tracking and gesture recognition.</p>
                </div>
              </Link>

              <Link className="launchpad-card" to="/text-to-sign">
                <span className="card-icon">🤟</span>
                <div className="card-body">
                  <h3>Text to ISL Video</h3>
                  <p>Translate words and sentences into verified ISL sign videos.</p>
                </div>
              </Link>

              <Link className="launchpad-card" to="/communication">
                <span className="card-icon">🔊</span>
                <div className="card-body">
                  <h3>Speech & TTS Assistant</h3>
                  <p>Two-way dialogue bridge with text-to-speech and microphone dictation.</p>
                </div>
              </Link>

              <Link className="launchpad-card" to="/emergency" style={{ borderLeft: '4px solid #ef4444' }}>
                <span className="card-icon">🚨</span>
                <div className="card-body">
                  <h3>Emergency Board</h3>
                  <p>High-contrast accessible tiles with instant audio distress siren.</p>
                </div>
              </Link>

              <Link className="launchpad-card" to="/learn">
                <span className="card-icon">📚</span>
                <div className="card-body">
                  <h3>Interactive Curriculum</h3>
                  <p>Step-by-step ISL lessons, flashcards, and scored quizzes.</p>
                </div>
              </Link>

              <Link className="launchpad-card" to="/xr-studio">
                <span className="card-icon">🥽</span>
                <div className="card-body">
                  <h3>XR Learning Studio</h3>
                  <p>Interactive 3D articulated hand model with 360° rotational controls.</p>
                </div>
              </Link>

              <Link className="launchpad-card" to="/trainer">
                <span className="card-icon">🧠</span>
                <div className="card-body">
                  <h3>ML Dataset & Trainer</h3>
                  <p>Capture hand landmarks and train custom classification models.</p>
                </div>
              </Link>

              <Link className="launchpad-card" to="/admin">
                <span className="card-icon">⚙️</span>
                <div className="card-body">
                  <h3>Admin Management</h3>
                  <p>Manage dictionary signs, lessons, video media, and datasets.</p>
                </div>
              </Link>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="dashboard-columns">
            <div className="dashboard-panel">
              <h2>Recent Learning Activity</h2>
              {analytics && analytics.recent_activity.length > 0 ? (
                <div className="content-list">
                  {analytics.recent_activity.map((act, idx) => (
                    <article className="list-row" key={idx}>
                      <div>
                        <strong>{act.lesson}</strong>
                        <p>{act.module} • {new Date(act.date).toLocaleDateString()}</p>
                      </div>
                      <span className="badge badge-accent">
                        {act.score !== null ? `${act.score}%` : 'Completed'}
                      </span>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="dim" style={{ padding: '1rem' }}>No recent quiz attempts. Start a lesson in Interactive Curriculum!</p>
              )}
            </div>

            <div className="dashboard-panel">
              <h2>Curriculum Category Mastery</h2>
              <div className="category-mastery-list">
                {analytics && Object.entries(analytics.category_progress).map(([cat, count]) => (
                  <div key={cat} className="mastery-item">
                    <div className="mastery-header">
                      <span>{cat}</span>
                      <strong>{count} Lessons / Quizzes</strong>
                    </div>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{ width: `${Math.min(100, count * 25)}%`, backgroundColor: '#38bdf8' }}
                      />
                    </div>
                  </div>
                ))}
                {(!analytics || Object.keys(analytics.category_progress).length === 0) && (
                  <p className="dim" style={{ padding: '1rem' }}>Practice lessons to see your category mastery progress.</p>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
