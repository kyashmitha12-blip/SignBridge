import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { AuthProvider } from './auth/AuthContext'

function renderApp(initialPath = '/') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('SignBridge XR frontend flows', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('shows the landing page and redirects protected routes to login', async () => {
    renderApp('/dashboard')
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    })
  })

  it('logs in, renders comprehensive ISL workspace navigation, and logs out', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.endsWith('/auth/login')) {
        return new Response(
          JSON.stringify({ access_token: 'header.eyJ1aWQiOiIxIiwiZXhwIjo5OTk5OTk5OTk5OX0.signature', token_type: 'bearer' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      if (url.endsWith('/users/me')) {
        return new Response(
          JSON.stringify({
            id: '1',
            email: 'test@example.com',
            full_name: 'Test User',
            is_active: true,
            created_at: '2026-01-01T00:00:00Z',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      if (url.endsWith('/auth/logout')) {
        return new Response(JSON.stringify({ message: 'Successfully logged out.' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      if (url.includes('/isl/analytics')) {
        return new Response(
          JSON.stringify({
            total_signs: 19,
            completed_lessons: 3,
            total_saved_phrases: 5,
            average_quiz_score: 95.0,
            streak_days: 4,
            recent_activity: [],
            category_progress: { Basics: 2, Emergency: 1 }
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      if (url.includes('/isl/signs') || url.includes('/isl/lessons') || url.includes('/phrasebook') || url.includes('/progress') || url.includes('/history')) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify({ detail: 'Not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      })
    }))

    renderApp('/login')
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'test@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password123!' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Welcome, Test User' })).toBeInTheDocument()
    })

    const nav = screen.getByRole('navigation', { name: 'Primary navigation' })
    expect(nav).toBeInTheDocument()
    expect(within(nav).getByText('Live Translator')).toBeInTheDocument()
    expect(within(nav).getByText('Text to Sign')).toBeInTheDocument()
    expect(within(nav).getByText('Emergency Board')).toBeInTheDocument()
    expect(within(nav).getByText('XR 3D Studio')).toBeInTheDocument()
    expect(within(nav).getByText('Dataset Trainer')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Log out' }))
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    })
  })
})
