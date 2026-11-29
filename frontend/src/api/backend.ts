import { apiRequest } from './client'
import type {
  AnalyticsSummary,
  ClassifyLandmarksResponse,
  DatasetSample,
  HistoryEntry,
  ISLLesson,
  ISLSign,
  PhrasebookEntry,
  ProgressEntry,
  TrainModelResponse,
  User,
  UserPreferences,
} from './types'

export const authApi = {
  register: (email: string, password: string, fullName?: string) =>
    apiRequest<User>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, full_name: fullName || null }),
    }),
  login: (email: string, password: string) =>
    apiRequest<{ access_token: string; token_type: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  logout: () =>
    apiRequest<{ message: string }>('/auth/logout', { method: 'POST' }),
}

export const userApi = {
  getMe: () => apiRequest<User>('/users/me'),
  updateMe: (payload: { full_name?: string | null; password?: string }) =>
    apiRequest<User>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getPreferences: () => apiRequest<UserPreferences>('/users/me/preferences'),
  updatePreferences: (payload: {
    theme?: string
    sign_language?: string
    accessibility_prefs?: string
  }) =>
    apiRequest<UserPreferences>('/users/me/preferences', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
}

export const phrasebookApi = {
  list: () => apiRequest<PhrasebookEntry[]>('/phrasebook'),
  create: (phrase: string, notes?: string) =>
    apiRequest<PhrasebookEntry>('/phrasebook', {
      method: 'POST',
      body: JSON.stringify({ phrase, sign_language: 'ISL', notes: notes || null }),
    }),
  remove: (id: string) =>
    apiRequest<void>(`/phrasebook/${id}`, { method: 'DELETE' }),
}

export const progressApi = {
  list: () => apiRequest<ProgressEntry[]>('/progress'),
  create: (module: string, lesson: string, score?: number) =>
    apiRequest<ProgressEntry>('/progress', {
      method: 'POST',
      body: JSON.stringify({ module, lesson, score: score ?? null }),
    }),
}

export const historyApi = {
  list: () => apiRequest<HistoryEntry[]>('/history'),
  create: (inputText: string, outputType = 'text') =>
    apiRequest<HistoryEntry>('/history', {
      method: 'POST',
      body: JSON.stringify({ input_text: inputText, output_type: outputType }),
    }),
}

export const islApi = {
  listSigns: (category?: string, search?: string) => {
    const params = new URLSearchParams()
    if (category && category !== 'All') params.set('category', category)
    if (search) params.set('search', search)
    const query = params.toString() ? `?${params.toString()}` : ''
    return apiRequest<ISLSign[]>(`/isl/signs${query}`)
  },
  getSign: (id: string) => apiRequest<ISLSign>(`/isl/signs/${id}`),
  createSign: (payload: Partial<ISLSign>) =>
    apiRequest<ISLSign>('/isl/signs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSign: (id: string, payload: Partial<ISLSign>) =>
    apiRequest<ISLSign>(`/isl/signs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteSign: (id: string) =>
    apiRequest<void>(`/isl/signs/${id}`, { method: 'DELETE' }),
  listLessons: () => apiRequest<ISLLesson[]>('/isl/lessons'),
  submitQuiz: (lessonId: string, score: number, totalQuestions: number, correctCount: number) =>
    apiRequest<{ message: string; score: number; passed: boolean }>(
      `/isl/lessons/${lessonId}/submit-quiz`,
      {
        method: 'POST',
        body: JSON.stringify({
          score,
          total_questions: totalQuestions,
          correct_count: correctCount,
        }),
      },
    ),
  getAnalytics: () => apiRequest<AnalyticsSummary>('/isl/analytics'),
}

export const trainerApi = {
  listSamples: (signLabel?: string) => {
    const query = signLabel ? `?sign_label=${encodeURIComponent(signLabel)}` : ''
    return apiRequest<DatasetSample[]>(`/trainer/dataset/samples${query}`)
  },
  recordSample: (signLabel: string, landmarks: number[][], handedness = 'Right') =>
    apiRequest<DatasetSample>('/trainer/dataset/samples', {
      method: 'POST',
      body: JSON.stringify({
        sign_label: signLabel,
        landmarks,
        handedness,
        source: 'webcam',
      }),
    }),
  deleteSample: (sampleId: string) =>
    apiRequest<void>(`/trainer/dataset/samples/${sampleId}`, { method: 'DELETE' }),
  seedDataset: () =>
    apiRequest<{ message: string; total: number }>('/trainer/dataset/seed', { method: 'POST' }),
  trainModel: (algorithm = 'RandomForest', modelName = 'ISL-Classifier-v1') =>
    apiRequest<TrainModelResponse>('/trainer/train', {
      method: 'POST',
      body: JSON.stringify({ algorithm, model_name: modelName }),
    }),
  classify: (landmarks: number[][], handedness = 'Right') =>
    apiRequest<ClassifyLandmarksResponse>('/trainer/classify', {
      method: 'POST',
      body: JSON.stringify({ landmarks, handedness }),
    }),
}
