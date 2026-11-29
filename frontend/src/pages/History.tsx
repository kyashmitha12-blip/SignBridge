import { useEffect, useState } from 'react'
import { historyApi } from '../api/backend'
import { ApiError } from '../api/client'
import type { HistoryEntry } from '../api/types'
import { EmptyState } from '../components/EmptyState'
import { ErrorState } from '../components/ErrorState'

export function TranslationHistory() {
  const [entries, setEntries] = useState<HistoryEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    historyApi.list()
      .then(setEntries)
      .catch((caught) => setError(caught instanceof ApiError ? caught.message : 'Unable to load history.'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="page">
      <div className="page-heading"><div><p className="eyebrow">Recent activity</p><h1>Translation History</h1></div></div>
      {error && <ErrorState message={error} />}
      {loading ? <div className="page-loading" role="status">Loading history…</div> : entries.length === 0 ? (
        <EmptyState title="No translations saved" message="Text saved from the communication workspace will appear here." />
      ) : (
        <div className="content-list">
          {entries.map((entry) => (
            <article className="list-row" key={entry.id}>
              <div><h2>{entry.input_text}</h2><p>{entry.output_type}</p></div>
              <time dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleDateString()}</time>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
