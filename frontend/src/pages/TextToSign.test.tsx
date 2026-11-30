import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { islApi } from '../api/backend'
import type { ISLSign } from '../api/types'
import { TextToSign } from './TextToSign'

vi.mock('../api/backend', () => ({
  islApi: {
    listSigns: vi.fn(),
  },
}))

const sign: ISLSign = {
  id: 'namaste',
  sign_name: 'Namaste',
  english_translation: 'Namaste',
  category: 'Greetings',
  description: 'Join both palms in front of the chest.',
  video_url: 'https://www.youtube.com/watch?v=5vHmvYA8Z6Q',
  animation_key: 'namaste',
  landmark_profile: null,
  difficulty: 'Beginner',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
}

describe('TextToSign video player', () => {
  beforeEach(() => {
    vi.mocked(islApi.listSigns).mockResolvedValue([sign])
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('embeds the official YouTube lesson for Namaste', async () => {
    render(<TextToSign />)

    expect(await screen.findByTitle('Official ISLRTC lesson: greetings and salutations')).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/5vHmvYA8Z6Q?rel=0',
    )
    expect(screen.getByText(/general lesson, not a Namaste-only clip/)).toBeInTheDocument()
  })

  it('continues to use the native player for direct video files', async () => {
    vi.mocked(islApi.listSigns).mockResolvedValue([
      { ...sign, video_url: 'https://example.com/namaste.mp4' },
    ])
    const { container } = render(<TextToSign />)

    await waitFor(() => {
      expect(container.querySelector('video')).toHaveAttribute('src', 'https://example.com/namaste.mp4')
    })
  })

  it('uses an official ISLRTC reference if a seeded direct video is unavailable', async () => {
    vi.mocked(islApi.listSigns).mockResolvedValue([
      { ...sign, sign_name: 'Hello', video_url: 'https://example.com/hello.mp4' },
    ])
    const { container } = render(<TextToSign />)

    await waitFor(() => expect(container.querySelector('video')).toBeInTheDocument())
    fireEvent.error(container.querySelector('video')!)

    expect(await screen.findByTitle('Greeting-I | Indian Sign Language')).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/U66xltPxeGw?rel=0',
    )
    expect(screen.getByText(/not a sign-specific clip/)).toBeInTheDocument()
  })
})
