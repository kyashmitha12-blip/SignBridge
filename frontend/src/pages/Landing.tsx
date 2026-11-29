import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export function Landing() {
  const { token } = useAuth()
  return (
    <main className="landing">
      <header className="landing-nav">
        <div className="brand"><span className="brand-mark">SB</span><span>SignBridge XR</span></div>
        <div className="landing-actions">
          {token ? (
            <Link className="button button-primary" to="/dashboard">Open dashboard</Link>
          ) : (
            <>
              <Link className="button button-quiet" to="/login">Log in</Link>
              <Link className="button button-primary" to="/register">Create account</Link>
            </>
          )}
        </div>
      </header>
      <section className="landing-hero">
        <div>
          <p className="eyebrow">Indian Sign Language learning and communication</p>
          <h1>Build clearer connections through sign.</h1>
          <p className="hero-copy">
            SignBridge XR brings learning, saved phrases, and translation history into one accessible workspace.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary button-large" to={token ? '/dashboard' : '/register'}>
              Get started
            </Link>
            <Link className="button button-outline button-large" to="/login">Sign in</Link>
          </div>
        </div>
        <div className="hero-panel" aria-label="SignBridge workspace preview">
          <p className="hero-panel-label">Your learning workspace</p>
          <div className="preview-row"><span>Daily practice</span><strong>Ready</strong></div>
          <div className="preview-row"><span>Saved phrases</span><strong>ISL</strong></div>
          <div className="preview-row"><span>Recent activity</span><strong>Synced</strong></div>
        </div>
      </section>
    </main>
  )
}
