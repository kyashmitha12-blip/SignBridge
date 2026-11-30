import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { islApi } from '../api/backend'
import type { ISLLesson } from '../api/types'
import { LearnCurriculum } from './Learn'

vi.mock('../api/backend', () => ({
  islApi: {
    listLessons: vi.fn(),
    submitQuiz: vi.fn(),
  },
}))

const lesson: ISLLesson = {
  id: 'greetings-lesson',
  title: 'Lesson 1: Essential ISL Greetings',
  category: 'Basics',
  order_index: 1,
  description: 'Learn essential ISL greetings.',
  sign_names: ['Namaste', 'Hello', 'Thank You', 'Welcome'],
  quiz_data: [],
  created_at: '2026-01-01T00:00:00Z',
}

describe('ISL lesson sign overview', () => {
  beforeEach(() => {
    vi.mocked(islApi.listLessons).mockResolvedValue([lesson])
  })

  it('shows every lesson sign and lets the learner select each card', async () => {
    render(<LearnCurriculum />)

    for (const signName of lesson.sign_names) {
      expect(await screen.findByRole('button', { name: new RegExp(signName) })).toBeInTheDocument()
    }

    fireEvent.click(screen.getByRole('button', { name: /Welcome/ }))
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Welcome' })).toBeInTheDocument())
    expect(screen.getByText('Studying Welcome · 4 of 4')).toBeInTheDocument()
  })
})
