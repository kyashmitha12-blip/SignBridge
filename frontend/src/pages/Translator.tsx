import { useEffect, useRef, useState } from 'react'
import { trainerApi, historyApi } from '../api/backend'
import { ApiError } from '../api/client'
import { ErrorState } from '../components/ErrorState'

// MediaPipe landmark connections for 21 hand points
const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [5, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [9, 13], [13, 14], [14, 15], [15, 16],// Ring
  [13, 17], [17, 18], [18, 19], [19, 20],// Pinky
  [0, 17]                               // Palm base
]

export function LiveTranslator() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isCameraActive, setIsCameraActive] = useState(false)
  const [predictedSign, setPredictedSign] = useState<string>('Waiting for sign…')
  const [confidence, setConfidence] = useState<number>(0)
  const [topPredictions, setTopPredictions] = useState<Array<{ sign: string; confidence: number }>>([])
  const [error, setError] = useState<string>('')
  const [handDetected, setHandDetected] = useState(false)
  const [handsCount, setHandsCount] = useState(0)
  const [recognizedSentence, setRecognizedSentence] = useState<string[]>([])
  const [isClassifying, setIsClassifying] = useState(false)
  const [handsModule, setHandsModule] = useState<any>(null)

  // Initialize MediaPipe Hands
  useEffect(() => {
    let active = true
    const initHands = async () => {
      try {
        // @ts-ignore
        const mpHands = await import('@mediapipe/hands')
        const HandsClass = mpHands.Hands || (mpHands as any).default?.Hands
        if (HandsClass) {
          const hands = new HandsClass({
            locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
          })
          hands.setOptions({
            maxNumHands: 2,
            modelComplexity: 1,
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5
          })
          if (active) setHandsModule(hands)
        }
      } catch (err) {
        console.warn('Local MediaPipe load notice; using Web API fallback:', err)
      }
    }
    initHands()
    return () => { active = false }
  }, [])

  // Start / Stop Camera
  const toggleCamera = async () => {
    if (isCameraActive) {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream
        stream.getTracks().forEach(track => track.stop())
        videoRef.current.srcObject = null
      }
      setIsCameraActive(false)
      setHandDetected(false)
      setHandsCount(0)
      return
    }

    try {
      setError('')
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' }
      })
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        setIsCameraActive(true)
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to access webcam. Please verify camera permissions.')
    }
  }

  // Frame processing loop
  useEffect(() => {
    if (!isCameraActive || !videoRef.current || !canvasRef.current) return

    let animationFrameId: number
    let lastClassificationTime = 0

    const processFrame = async () => {
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas || video.readyState < 2) {
        animationFrameId = requestAnimationFrame(processFrame)
        return
      }

      const ctx = canvas.getContext('2d')
      if (!ctx) return

      canvas.width = video.videoWidth || 640
      canvas.height = video.videoHeight || 480

      // Mirror display for natural signer experience
      ctx.save()
      ctx.scale(-1, 1)
      ctx.drawImage(video, -canvas.width, 0, canvas.width, canvas.height)
      ctx.restore()

      if (handsModule) {
        handsModule.onResults((results: any) => {
          if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
            setHandDetected(true)
            const numHands = results.multiHandLandmarks.length
            setHandsCount(numHands)
            
            // Draw all detected hands (bimanual support)
            results.multiHandLandmarks.forEach((landmarks: any[], hIdx: number) => {
              const color = hIdx === 0 ? '#38bdf8' : '#34d399'
              drawSkeleton(ctx, landmarks, canvas.width, canvas.height, color)
            })

            const now = Date.now()
            if (now - lastClassificationTime > 350 && !isClassifying) {
              lastClassificationTime = now
              // If two hands present, concatenate landmarks for bimanual classifier
              let landmarkPoints: number[][] = []
              results.multiHandLandmarks.forEach((h: any[]) => {
                landmarkPoints.push(...h.map((l: any) => [l.x, l.y, l.z || 0.0]))
              })
              classifyLandmarks(landmarkPoints)
            }
          } else {
            setHandDetected(false)
            setHandsCount(0)
          }
        })
        try {
          await handsModule.send({ image: video })
        } catch {
          // ignore transient frame send errors
        }
      } else {
        // Fallback simulation/visual guide when offline CDN isn't reachable
        drawVisualGuide(ctx, canvas.width, canvas.height)
      }

      animationFrameId = requestAnimationFrame(processFrame)
    }

    animationFrameId = requestAnimationFrame(processFrame)

    return () => {
      cancelAnimationFrame(animationFrameId)
    }
  }, [isCameraActive, handsModule, isClassifying])

  const drawSkeleton = (ctx: CanvasRenderingContext2D, landmarks: any[], width: number, height: number, strokeColor = '#38bdf8') => {
    ctx.strokeStyle = strokeColor
    ctx.lineWidth = 3

    for (const [start, end] of HAND_CONNECTIONS) {
      const p1 = landmarks[start]
      const p2 = landmarks[end]
      // Account for mirrored canvas
      const x1 = (1 - p1.x) * width
      const y1 = p1.y * height
      const x2 = (1 - p2.x) * width
      const y2 = p2.y * height

      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.stroke()
    }

    // Draw joints
    for (const p of landmarks) {
      const x = (1 - p.x) * width
      const y = p.y * height
      ctx.fillStyle = '#f43f5e'
      ctx.beginPath()
      ctx.arc(x, y, 5, 0, 2 * Math.PI)
      ctx.fill()
    }
  }

  const drawVisualGuide = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)'
    ctx.lineWidth = 2
    ctx.strokeRect(width * 0.25, height * 0.2, width * 0.5, height * 0.6)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
    ctx.font = '14px system-ui'
    ctx.fillText('Position hand inside frame', width * 0.32, height * 0.15)
  }

  const classifyLandmarks = async (points: number[][]) => {
    setIsClassifying(true)
    try {
      const res = await trainerApi.classify(points, 'Right')
      setPredictedSign(res.predicted_sign)
      setConfidence(res.confidence)
      setTopPredictions(res.top_predictions)

      if (res.is_confident && res.predicted_sign !== 'Waiting for sign…') {
        setRecognizedSentence(prev => {
          if (prev[prev.length - 1] !== res.predicted_sign) {
            return [...prev, res.predicted_sign].slice(-10)
          }
          return prev
        })
      }
    } catch {
      // Backend error or non-active classification
    } finally {
      setIsClassifying(false)
    }
  }

  const saveToHistory = async () => {
    const text = recognizedSentence.join(' ')
    if (!text.trim()) return
    try {
      await historyApi.create(text, 'sign_recognition')
      alert('Recognized sequence saved to translation history.')
    } catch (e: any) {
      setError(e instanceof ApiError ? e.message : 'Failed to save history.')
    }
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Real-Time ISL Vision</p>
          <h1>Live Sign Translator</h1>
        </div>
        <button
          className={`button ${isCameraActive ? 'button-outline' : 'button-primary'}`}
          type="button"
          onClick={toggleCamera}
        >
          {isCameraActive ? 'Stop Camera' : 'Start Camera'}
        </button>
      </div>

      {error && <ErrorState message={error} />}

      <div className="translator-grid">
        <div className="video-card">
          <div className="video-wrapper">
            <video ref={videoRef} playsInline muted style={{ display: 'none' }} />
            <canvas ref={canvasRef} className="camera-canvas" />
            {!isCameraActive && (
              <div className="camera-placeholder">
                <p>Camera is currently turned off.</p>
                <button className="button button-primary" onClick={toggleCamera}>
                  Turn on Camera
                </button>
              </div>
            )}
            {isCameraActive && (
              <div className={`tracking-pill ${handDetected ? 'active' : ''}`}>
                <span className="dot" />
                {handDetected ? (handsCount === 2 ? 'Both Hands Active (Bimanual ISL)' : '1 Hand Active (21 Landmarks)') : 'Show your hands to the camera'}
              </div>
            )}
          </div>

          <div className="sentence-strip">
            <strong>Recognized Transcript:</strong>
            <div className="words-flow">
              {recognizedSentence.length === 0 ? (
                <span className="placeholder-text">Signs you perform will appear here…</span>
              ) : (
                recognizedSentence.map((word, idx) => (
                  <span key={idx} className="sign-token">{word}</span>
                ))
              )}
            </div>
            {recognizedSentence.length > 0 && (
              <div className="strip-actions">
                <button className="button button-quiet" onClick={() => setRecognizedSentence([])}>Clear</button>
                <button className="button button-primary" onClick={saveToHistory}>Save to History</button>
              </div>
            )}
          </div>
        </div>

        <div className="prediction-card">
          <h2>Current Recognition</h2>
          <div className="live-badge">
            <span className="label">Predicted ISL Sign</span>
            <div className="sign-display">{predictedSign}</div>
            <div className="confidence-meter">
              <div className="meter-label">
                <span>Confidence</span>
                <strong>{Math.round(confidence * 100)}%</strong>
              </div>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{
                    width: `${Math.round(confidence * 100)}%`,
                    backgroundColor: confidence > 0.6 ? '#10b981' : confidence > 0.35 ? '#f59e0b' : '#ef4444'
                  }}
                />
              </div>
            </div>
          </div>

          <h3>Alternative Candidates</h3>
          <ul className="candidate-list">
            {topPredictions.slice(1, 4).map((cand, idx) => (
              <li key={idx}>
                <span>{cand.sign}</span>
                <strong>{Math.round(cand.confidence * 100)}%</strong>
              </li>
            ))}
            {topPredictions.length <= 1 && (
              <li className="dim">Perform an ISL sign into the camera view…</li>
            )}
          </ul>

          <div className="info-callout">
            <strong>Technical Note</strong>
            <p>
              Recognition utilizes 21 3D hand keypoints normalized relative to the wrist with scale and angle invariance.
              Full Indian Sign Language also incorporates facial expression, head tilt, and continuous syntactic movement.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
