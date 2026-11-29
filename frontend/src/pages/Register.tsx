import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { ApiError } from '../api/client'

export function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await register(email.trim(), password, fullName.trim())
      navigate('/login', { replace: true, state: { registered: true } })
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to create account.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <Link className="brand auth-brand" to="/">
        <span className="brand-mark">SB</span><span>SignBridge XR</span>
      </Link>
      <section className="auth-card" aria-labelledby="register-title">
        <p className="eyebrow">Create your workspace</p>
        <h1 id="register-title">Register</h1>
        {error && <div className="error-state" role="alert">{error}</div>}
        <form onSubmit={handleSubmit} className="form">
          <label>Full name<input value={fullName} onChange={(e) => setFullName(e.target.value)} required autoComplete="name" /></label>
          <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
          <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" /></label>
          <button className="button button-primary button-full" type="submit" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>
        <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
      </section>
    </main>
  )
}
