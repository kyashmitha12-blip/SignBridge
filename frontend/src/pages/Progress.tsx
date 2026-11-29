import { useEffect, useState, type FormEvent } from 'react'
import { progressApi } from '../api/backend'
import { ApiError } from '../api/client'
import type { ProgressEntry } from '../api/types'
import { EmptyState } from '../components/EmptyState'
import { ErrorState } from '../components/ErrorState'

export function Progress() {
  const [entries, setEntries] = useState<ProgressEntry[]>([])
  const [module, setModule] = useState('')
  const [lesson, setLesson] = useState('')
  const [score, setScore] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      setEntries(await progressApi.list())
      setError('')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load learning progress.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const add = async (event: FormEvent) => {
    event.preventDefault()
    try {
      await progressApi.create(module.trim(), lesson.trim(), score ? Number(score) : undefined)
      setModule('')
      setLesson('')
      setScore('')
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to record progress.')
    }
  }

  return (
    <div className="page">
      <div className="page-heading"><div><p className="eyebrow">Learning</p><h1>Progress</h1></div></div>
      {error && <ErrorState message={error} />}
      <form className="inline-form progress-form" onSubmit={add}>
        <label>Module<input value={module} onChange={(e) => setModule(e.target.value)} required maxLength={200} /></label>
        <label>Lesson<input value={lesson} onChange={(e) => setLesson(e.target.value)} required maxLength={200} /></label>
        <label>Score<input type="number" min="0" max="100" value={score} onChange={(e) => setScore(e.target.value)} /></label>
        <button className="button button-primary" type="submit">Record</button>
      </form>
      {loading ? <div className="page-loading" role="status">Loading progress…</div> : entries.length === 0 ? (
        <EmptyState title="No progress recorded" message="Record a completed module or lesson to start your learning history." />
      ) : (
        <div className="content-list">
          {entries.map((entry) => (
            <article className="list-row" key={entry.id}>
              <div><h2>{entry.module}</h2><p>{entry.lesson}</p></div>
              <strong>{entry.score === null ? 'Recorded' : `${entry.score}%`}</strong>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
