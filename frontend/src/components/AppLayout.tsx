import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

const links = [
  ['Dashboard', '/dashboard', '📊'],
  ['Live Translator', '/translator', '👁️'],
  ['Text to Sign', '/text-to-sign', '🤟'],
  ['Speech Studio', '/communication', '🔊'],
  ['Emergency Board', '/emergency', '🚨'],
  ['Lessons & Quizzes', '/learn', '📚'],
  ['XR 3D Studio', '/xr-studio', '🥽'],
  ['Dataset Trainer', '/trainer', '🧠'],
  ['Phrasebook', '/phrasebook', '📖'],
  ['History', '/history', '🕒'],
  ['Progress', '/progress', '📈'],
  ['Admin Console', '/admin', '⚙️'],
  ['Profile', '/profile', '👤'],
  ['Settings', '/settings', '🎨'],
]

export function AppLayout() {
  const { user, logout } = useAuth()

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <NavLink className="brand brand-link" to="/dashboard" aria-label="SignBridge dashboard">
          <span className="brand-mark">SB</span>
          <div className="brand-text">
            <span className="brand-title">SignBridge XR</span>
            <span className="brand-badge">ISL Edition</span>
          </div>
        </NavLink>

        <nav className="side-nav" aria-label="Primary navigation">
          {links.map(([label, path, icon]) => (
            <NavLink key={path} to={path} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <span className="nav-icon">{icon}</span>
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-info-chip">
            <span className="user-avatar">{user?.full_name?.charAt(0) || user?.email?.charAt(0) || 'U'}</span>
            <div className="user-details">
              <strong>{user?.full_name || 'Signer'}</strong>
              <small>{user?.email}</small>
            </div>
          </div>
          <button className="button button-quiet sidebar-logout" type="button" onClick={() => void logout()}>
            Log out
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <span className="topbar-label">Indian Sign Language (ISL) Workspace</span>
          </div>
          <div className="topbar-right">
            <span className="isl-badge">ISL Active</span>
            <NavLink className="topbar-user" to="/profile">{user?.full_name || user?.email}</NavLink>
          </div>
        </header>
        <Outlet />
      </main>
    </div>
  )
}
