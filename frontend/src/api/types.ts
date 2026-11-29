export interface User {
  id: string
  email: string
  full_name: string | null
  is_active: boolean
  created_at: string
}

export interface UserPreferences {
  theme: string
  sign_language: string
  accessibility_prefs: string
}

export interface PhrasebookEntry {
  id: string
  phrase: string
  sign_language: string
  notes: string | null
  created_at: string
}

export interface ProgressEntry {
  id: string
  module: string
  lesson: string
  score: number | null
  completed_at: string
}

export interface HistoryEntry {
  id: string
  input_text: string
  output_type: string
  created_at: string
}

export interface ISLSign {
  id: string
  sign_name: string
  english_translation: string
  category: string
  description: string
  video_url: string | null
  animation_key: string | null
  landmark_profile: string | null
  difficulty: string
  is_active: boolean
  created_at: string
}

export interface QuizQuestion {
  id: string
  question: string
  options: string[]
  correct_index: number
  explanation?: string
}

export interface ISLLesson {
  id: string
  title: string
  category: string
  order_index: number
  description: string
  sign_names: string[]
  quiz_data: QuizQuestion[]
  created_at: string
}

export interface AnalyticsSummary {
  total_signs: number
  completed_lessons: number
  total_saved_phrases: number
  average_quiz_score: number
  streak_days: number
  recent_activity: Array<{
    module: string
    lesson: string
    score: number | null
    date: string
  }>
  category_progress: Record<string, number>
}

export interface DatasetSample {
  id: string
  sign_label: string
  handedness: string
  source: string
  captured_at: string
}

export interface TrainModelResponse {
  model_id: string
  model_name: string
  algorithm: string
  sample_count: number
  classes: string[]
  accuracy: number
  report: any
}

export interface ClassifyLandmarksResponse {
  predicted_sign: string
  confidence: number
  top_predictions: Array<{ sign: string; confidence: number }>
  is_confident: boolean
}
