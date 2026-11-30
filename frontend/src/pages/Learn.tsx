import { useEffect, useState } from 'react'
import { islApi } from '../api/backend'
import { ApiError } from '../api/client'
import type { ISLLesson } from '../api/types'
import { ErrorState } from '../components/ErrorState'

export function LearnCurriculum() {
  const [lessons, setLessons] = useState<ISLLesson[]>([])
  const [activeLesson, setActiveLesson] = useState<ISLLesson | null>(null)
  const [mode, setMode] = useState<'study' | 'quiz' | 'practice'>('study')
  const [currentCardIndex, setCurrentCardIndex] = useState(0)

  // Quiz State
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null)
  const [quizScore, setQuizScore] = useState(0)
  const [quizSubmitted, setQuizSubmitted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  const loadLessons = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await islApi.listLessons()
      setLessons(data)
      if (data.length > 0 && !activeLesson) {
        setActiveLesson(data[0])
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load ISL curriculum.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadLessons()
  }, [])

  const startQuiz = () => {
    setMode('quiz')
    setCurrentQuestionIndex(0)
    setSelectedAnswer(null)
    setQuizScore(0)
    setQuizSubmitted(false)
  }

  const handleAnswerSelect = (optionIdx: number) => {
    if (selectedAnswer !== null) return
    setSelectedAnswer(optionIdx)
    const currentQ = activeLesson?.quiz_data[currentQuestionIndex]
    if (currentQ && optionIdx === currentQ.correct_index) {
      setQuizScore(prev => prev + 1)
    }
  }

  const nextQuestion = async () => {
    if (!activeLesson) return
    if (currentQuestionIndex + 1 < activeLesson.quiz_data.length) {
      setCurrentQuestionIndex(prev => prev + 1)
      setSelectedAnswer(null)
    } else {
      // Finished all questions - submit to backend
      const total = activeLesson.quiz_data.length
      const finalScorePct = Math.round((quizScore / total) * 100)
      setQuizSubmitted(true)
      try {
        await islApi.submitQuiz(activeLesson.id, finalScorePct, total, quizScore)
        setStatus(`Quiz completed! Score recorded: ${finalScorePct}%`)
      } catch (err: any) {
        setError(err instanceof ApiError ? err.message : 'Failed to record quiz score.')
      }
    }
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Interactive Curriculum</p>
          <h1>ISL Lessons & Quizzes</h1>
        </div>
      </div>

      {error && <ErrorState message={error} />}
      {status && <div className="success-state" role="status">{status}</div>}

      <div className="curriculum-layout">
        {/* Lesson Roadmap sidebar */}
        <div className="roadmap-card">
          <h2>Lessons Curriculum</h2>
          {loading ? (
            <p>Loading curriculum…</p>
          ) : (
            <div className="lesson-list">
              {lessons.map(lesson => (
                <div
                  key={lesson.id}
                  className={`lesson-item ${activeLesson?.id === lesson.id ? 'active' : ''}`}
                  onClick={() => {
                    setActiveLesson(lesson)
                    setMode('study')
                    setCurrentCardIndex(0)
                    setStatus('')
                    setError('')
                  }}
                >
                  <div className="lesson-badge">{lesson.category}</div>
                  <h3>{lesson.title}</h3>
                  <p>{lesson.description}</p>
                  <small>{lesson.sign_names.length} Signs • {lesson.quiz_data.length} Quiz Questions</small>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Lesson Content Viewer */}
        <div className="lesson-viewer">
          {activeLesson && (
            <>
              <div className="viewer-header">
                <div>
                  <span className="eyebrow">{activeLesson.category}</span>
                  <h2>{activeLesson.title}</h2>
                </div>
                <div className="mode-toggle">
                  <button
                    className={`button ${mode === 'study' ? 'button-primary' : 'button-outline'}`}
                    onClick={() => setMode('study')}
                  >
                    📖 Study Signs
                  </button>
                  <button
                    className={`button ${mode === 'quiz' ? 'button-primary' : 'button-outline'}`}
                    onClick={startQuiz}
                  >
                    ✏️ Take Quiz ({activeLesson.quiz_data.length})
                  </button>
                </div>
              </div>

              {/* STUDY MODE */}
              {mode === 'study' && (
                <div className="study-card">
                  <div className="study-nav">
                    <span>Studying {activeLesson.sign_names[currentCardIndex]} · {currentCardIndex + 1} of {activeLesson.sign_names.length}</span>
                    <div className="button-group">
                      <button
                        className="button button-quiet"
                        disabled={currentCardIndex === 0}
                        onClick={() => setCurrentCardIndex(prev => prev - 1)}
                      >
                        Previous
                      </button>
                      <button
                        className="button button-primary"
                        disabled={currentCardIndex >= activeLesson.sign_names.length - 1}
                        onClick={() => setCurrentCardIndex(prev => prev + 1)}
                      >
                        Next Sign
                      </button>
                    </div>
                  </div>

                  <div className="lesson-sign-picker" role="group" aria-label="All signs in this lesson">
                    {activeLesson.sign_names.map((signName, index) => (
                      <button
                        key={`${activeLesson.id}-${signName}`}
                        className={`lesson-sign-choice ${currentCardIndex === index ? 'active' : ''}`}
                        type="button"
                        aria-pressed={currentCardIndex === index}
                        onClick={() => setCurrentCardIndex(index)}
                      >
                        <span>Sign {String(index + 1).padStart(2, '0')}</span>
                        <strong>{signName}</strong>
                      </button>
                    ))}
                  </div>

                  <div className="sign-flashcard" key={`${activeLesson.id}-${currentCardIndex}`}>
                    <div className="card-illustration sign-number" aria-hidden="true">
                      {String(currentCardIndex + 1).padStart(2, '0')}
                    </div>
                    <h3>{activeLesson.sign_names[currentCardIndex]}</h3>
                    <p>Indian Sign Language Core Vocabulary</p>
                    <div className="instruction-box">
                      <strong>Practice Tip:</strong>
                      <p>
                        Keep your wrist flexible and position the hand at chest or chin height. Pay attention to palm orientation
                        and whether fingers are straight or curled.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* QUIZ MODE */}
              {mode === 'quiz' && (
                <div className="quiz-card">
                  {!quizSubmitted ? (
                    <div>
                      <div className="quiz-progress-bar">
                        <span>Question {currentQuestionIndex + 1} of {activeLesson.quiz_data.length}</span>
                        <div className="bar-track">
                          <div
                            className="bar-fill"
                            style={{ width: `${((currentQuestionIndex + 1) / activeLesson.quiz_data.length) * 100}%` }}
                          />
                        </div>
                      </div>

                      <div className="quiz-question-box">
                        <h3>{activeLesson.quiz_data[currentQuestionIndex]?.question}</h3>
                        <div className="options-grid">
                          {activeLesson.quiz_data[currentQuestionIndex]?.options.map((opt, idx) => {
                            const isCorrect = idx === activeLesson.quiz_data[currentQuestionIndex].correct_index
                            const isSelected = selectedAnswer === idx
                            let btnClass = 'quiz-option'
                            if (selectedAnswer !== null) {
                              if (isCorrect) btnClass += ' correct'
                              else if (isSelected) btnClass += ' wrong'
                            }

                            return (
                              <button
                                key={idx}
                                className={btnClass}
                                onClick={() => handleAnswerSelect(idx)}
                              >
                                <span className="opt-marker">{String.fromCharCode(65 + idx)}</span>
                                <span>{opt}</span>
                              </button>
                            )
                          })}
                        </div>

                        {selectedAnswer !== null && (
                          <div className="explanation-callout">
                            <strong>Explanation:</strong>
                            <p>{activeLesson.quiz_data[currentQuestionIndex]?.explanation}</p>
                            <button className="button button-primary" onClick={nextQuestion}>
                              {currentQuestionIndex + 1 < activeLesson.quiz_data.length ? 'Next Question →' : 'Submit Quiz'}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="quiz-summary-box">
                      <div className="score-circle">
                        <strong>{Math.round((quizScore / activeLesson.quiz_data.length) * 100)}%</strong>
                        <span>Score</span>
                      </div>
                      <h3>{quizScore >= activeLesson.quiz_data.length * 0.6 ? '🎉 Great Job! Lesson Passed' : 'Keep Practicing!'}</h3>
                      <p>You scored {quizScore} out of {activeLesson.quiz_data.length} correctly.</p>
                      <button className="button button-primary" onClick={startQuiz}>Retake Quiz</button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
