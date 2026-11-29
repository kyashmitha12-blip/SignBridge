import { useEffect, useState, type FormEvent } from 'react'
import { islApi, trainerApi } from '../api/backend'
import { ApiError } from '../api/client'
import type { ISLSign } from '../api/types'
import { ErrorState } from '../components/ErrorState'

export function AdminManagement() {
  const [signs, setSigns] = useState<ISLSign[]>([])
  const [sampleCount, setSampleCount] = useState(0)
  const [activeTab, setActiveTab] = useState<'signs' | 'addSign' | 'stats'>('signs')

  // New Sign Form State
  const [signName, setSignName] = useState('')
  const [translation, setTranslation] = useState('')
  const [category, setCategory] = useState('Greetings')
  const [description, setDescription] = useState('')
  const [videoUrl, setVideoUrl] = useState('')
  const [difficulty, setDifficulty] = useState('Beginner')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  const loadData = async () => {
    setLoading(true)
    setError('')
    try {
      const [signList, samples] = await Promise.all([
        islApi.listSigns(),
        trainerApi.listSamples()
      ])
      setSigns(signList)
      setSampleCount(samples.length)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load admin data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [])

  const handleCreateSign = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setStatus('')
    try {
      await islApi.createSign({
        sign_name: signName.trim(),
        english_translation: translation.trim(),
        category,
        description: description.trim(),
        video_url: videoUrl.trim() || null,
        difficulty
      })
      setStatus(`Sign "${signName}" added to Indian Sign Language dictionary.`)
      setSignName('')
      setTranslation('')
      setDescription('')
      setVideoUrl('')
      setActiveTab('signs')
      await loadData()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Failed to create sign.')
    }
  }

  const handleDeleteSign = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to remove sign "${name}"?`)) return
    try {
      await islApi.deleteSign(id)
      setStatus(`Sign "${name}" deleted.`)
      await loadData()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Failed to delete sign.')
    }
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Platform Administration</p>
          <h1>Admin Management Console</h1>
        </div>
      </div>

      {error && <ErrorState message={error} />}
      {status && <div className="success-state" role="status">{status}</div>}

      <div className="category-tabs">
        <button
          className={`category-tab ${activeTab === 'signs' ? 'active' : ''}`}
          onClick={() => setActiveTab('signs')}
        >
          Manage Signs ({signs.length})
        </button>
        <button
          className={`category-tab ${activeTab === 'addSign' ? 'active' : ''}`}
          onClick={() => setActiveTab('addSign')}
        >
          ➕ Add New ISL Sign
        </button>
        <button
          className={`category-tab ${activeTab === 'stats' ? 'active' : ''}`}
          onClick={() => setActiveTab('stats')}
        >
          System Statistics
        </button>
      </div>

      {loading ? (
        <div className="page-loading">Loading management data…</div>
      ) : activeTab === 'signs' && (
        <div className="admin-table-card">
          <h2>ISL Dictionary Entries</h2>
          <div className="samples-table-wrapper">
            <table className="samples-table">
              <thead>
                <tr>
                  <th>Sign Name</th>
                  <th>English Translation</th>
                  <th>Category</th>
                  <th>Difficulty</th>
                  <th>Media Type</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {signs.map(sign => (
                  <tr key={sign.id}>
                    <td><strong>{sign.sign_name}</strong></td>
                    <td>{sign.english_translation}</td>
                    <td><span className="badge">{sign.category}</span></td>
                    <td>{sign.difficulty}</td>
                    <td>{sign.video_url ? '🎥 Video' : '🤟 3D Kinematics'}</td>
                    <td>
                      <button
                        className="button button-quiet button-small"
                        onClick={() => handleDeleteSign(sign.id, sign.sign_name)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {!loading && activeTab === 'addSign' && (
        <div className="admin-form-card">
          <h2>Create New Indian Sign Language Entry</h2>
          <form className="form" onSubmit={handleCreateSign}>
            <div className="form-grid">
              <label>
                Sign Name (e.g. Namaste, Water, Food)
                <input
                  required
                  value={signName}
                  onChange={(e) => setSignName(e.target.value)}
                />
              </label>
              <label>
                English Translation / Meaning
                <input
                  required
                  value={translation}
                  onChange={(e) => setTranslation(e.target.value)}
                />
              </label>
            </div>

            <div className="form-grid">
              <label>
                Category
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="Greetings">Greetings</option>
                  <option value="Emergency">Emergency</option>
                  <option value="Everyday">Everyday</option>
                  <option value="Alphabet">Alphabet</option>
                  <option value="Numbers">Numbers</option>
                  <option value="Communication">Communication</option>
                </select>
              </label>
              <label>
                Difficulty
                <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </label>
            </div>

            <label>
              Video Demonstration URL (YouTube, MP4, or WebM)
              <input
                type="url"
                placeholder="https://www.youtube.com/watch?v=... or https://example.com/videos/sign.mp4"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
              />
            </label>

            <label>
              Anatomical Instruction / Description
              <textarea
                required
                rows={4}
                placeholder="Explain the hand posture, movement direction, palm orientation, and facial cues…"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>

            <button className="button button-primary button-large" type="submit">
              Save Sign to Database
            </button>
          </form>
        </div>
      )}
      {!loading && activeTab === 'stats' && (
        <div className="stats-dashboard">
          <div className="metric-grid">
            <div className="metric-card">
              <span>Dictionary Signs</span>
              <strong>{signs.length}</strong>
            </div>
            <div className="metric-card">
              <span>Collected ML Samples</span>
              <strong>{sampleCount}</strong>
            </div>
            <div className="metric-card">
              <span>Database Status</span>
              <strong>Active (SQLite)</strong>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
