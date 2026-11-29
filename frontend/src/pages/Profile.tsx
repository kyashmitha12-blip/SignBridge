import { useEffect, useState, type FormEvent } from 'react'
import { userApi } from '../api/backend'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import type { User } from '../api/types'
import { ErrorState } from '../components/ErrorState'

export function Profile() {
  const { refreshUser } = useAuth()
  const [profile, setProfile] = useState<User | null>(null)
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    userApi.getMe()
      .then((data) => {
        setProfile(data)
        setFullName(data.full_name || '')
      })
      .catch((caught) => setError(caught instanceof ApiError ? caught.message : 'Unable to load profile.'))
      .finally(() => setLoading(false))
  }, [])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setStatus('')
    setSaving(true)
    try {
      const payload: { full_name?: string; password?: string } = { full_name: fullName.trim() }
      if (password) payload.password = password
      const updated = await userApi.updateMe(payload)
      setProfile(updated)
      setPassword('')
      setStatus('Profile updated.')
      await refreshUser()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to update profile.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="page-loading" role="status">Loading profile…</div>

  return (
    <div className="page">
      <div className="page-heading"><div><p className="eyebrow">Account</p><h1>Profile</h1></div></div>
      {error && <ErrorState message={error} />}
      {status && <div className="success-state" role="status">{status}</div>}
      {profile && (
        <form className="profile-form form" onSubmit={save}>
          <label>Email<input value={profile.email} readOnly /></label>
          <label>Full name<input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={200} /></label>
          <label>New password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} autoComplete="new-password" placeholder="Leave blank to keep current password" /></label>
          <button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
        </form>
      )}
    </div>
  )
}
