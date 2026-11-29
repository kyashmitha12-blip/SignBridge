import { useEffect, useState, type FormEvent } from 'react'
import { phrasebookApi } from '../api/backend'
import { ApiError } from '../api/client'
import type { PhrasebookEntry } from '../api/types'
import { EmptyState } from '../components/EmptyState'
import { ErrorState } from '../components/ErrorState'

export function Phrasebook() {
  const [entries, setEntries] = useState<PhrasebookEntry[]>([])
  const [phrase, setPhrase] = useState('')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      setEntries(await phrasebookApi.list())
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load phrasebook.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const add = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    try {
      await phrasebookApi.create(phrase.trim(), notes.trim())
      setPhrase('')
      setNotes('')
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to add phrase.')
    }
  }

  const remove = async (id: string) => {
    try {
      await phrasebookApi.remove(id)
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to delete phrase.')
    }
  }

  return (
    <div className="page">
      <div className="page-heading"><div><p className="eyebrow">ISL reference</p><h1>Phrasebook</h1></div></div>
      {error && <ErrorState message={error} />}
      <form className="inline-form" onSubmit={add}>
        <label>Phrase<input value={phrase} onChange={(e) => setPhrase(e.target.value)} required maxLength={2000} /></label>
        <label>Notes<input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={5000} /></label>
        <button className="button button-primary" type="submit">Save phrase</button>
      </form>
      {loading ? <div className="page-loading" role="status">Loading phrases…</div> : entries.length === 0 ? (
        <EmptyState title="No saved phrases" message="Add your first phrase to build a personal ISL reference." />
      ) : (
        <div className="content-list">
          {entries.map((entry) => (
            <article className="list-row" key={entry.id}>
              <div><h2>{entry.phrase}</h2>{entry.notes && <p>{entry.notes}</p>}</div>
              <button className="button button-quiet" type="button" onClick={() => void remove(entry.id)}>Delete</button>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
