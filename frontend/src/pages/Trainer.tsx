import { useEffect, useRef, useState } from 'react'
import { trainerApi } from '../api/backend'
import { ApiError } from '../api/client'
import type { DatasetSample, TrainModelResponse } from '../api/types'
import { ErrorState } from '../components/ErrorState'

export function DatasetTrainer() {
  const [samples, setSamples] = useState<DatasetSample[]>([])
  const [signLabel, setSignLabel] = useState('Namaste')
  const [customLabel, setCustomLabel] = useState('')
  const [algorithm, setAlgorithm] = useState('RandomForest')
  const [isTraining, setIsTraining] = useState(false)
  const [trainResult, setTrainResult] = useState<TrainModelResponse | null>(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  const videoRef = useRef<HTMLVideoElement>(null)
  const [cameraActive, setCameraActive] = useState(false)
  const [handsModule, setHandsModule] = useState<any>(null)
  const currentLandmarks = useRef<number[][] | null>(null)

  const loadSamples = async () => {
    setError('')
    try {
      const data = await trainerApi.listSamples()
      setSamples(data)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load dataset samples.')
    }
  }

  useEffect(() => {
    void loadSamples()
  }, [])

  // Camera & MediaPipe initialization
  useEffect(() => {
    let active = true
    const init = async () => {
      try {
        // @ts-ignore
        const mpHands = await import('@mediapipe/hands')
        const HandsClass = mpHands.Hands || (mpHands as any).default?.Hands
        if (HandsClass) {
          const hands = new HandsClass({
            locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
          })
          hands.setOptions({ maxNumHands: 1, modelComplexity: 1, minDetectionConfidence: 0.5 })
          hands.onResults((res: any) => {
            if (res.multiHandLandmarks && res.multiHandLandmarks.length > 0) {
              currentLandmarks.current = res.multiHandLandmarks[0].map((l: any) => [l.x, l.y, l.z || 0.0])
            } else {
              currentLandmarks.current = null
            }
          })
          if (active) setHandsModule(hands)
        }
      } catch (err) {
        console.warn('MediaPipe trainer load notice:', err)
      }
    }
    init()
    return () => { active = false }
  }, [])

  const startCamera = async () => {
    try {
      setError('')
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 480, height: 360 } })
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        setCameraActive(true)
      }
    } catch (err: any) {
      setError(err?.message || 'Camera permission required.')
    }
  }

  // Continuous frame pump for MediaPipe
  useEffect(() => {
    if (!cameraActive || !handsModule || !videoRef.current) return
    let animId: number
    const sendFrame = async () => {
      if (videoRef.current && videoRef.current.readyState >= 2) {
        try {
          await handsModule.send({ image: videoRef.current })
        } catch {}
      }
      animId = requestAnimationFrame(sendFrame)
    }
    animId = requestAnimationFrame(sendFrame)
    return () => cancelAnimationFrame(animId)
  }, [cameraActive, handsModule])

  // Capture single landmark frame
  const captureCurrentSample = async () => {
    const label = customLabel.trim() || signLabel
    if (!label) {
      setError('Please provide a sign label.')
      return
    }

    if (!currentLandmarks.current) {
      setError('No hand detected in camera frame. Position your hand clearly in front of the lens.')
      return
    }

    try {
      setError('')
      await trainerApi.recordSample(label, currentLandmarks.current, 'Right')
      setStatus(`Captured sample for "${label}".`)
      await loadSamples()
    } catch (err: any) {
      setError(err instanceof ApiError ? err.message : 'Failed to record landmark sample.')
    }
  }

  // Seed default dataset
  const seedBenchmark = async () => {
    setError('')
    setStatus('Seeding canonical ISL benchmark dataset…')
    try {
      const res = await trainerApi.seedDataset()
      setStatus(res.message)
      await loadSamples()
    } catch (err: any) {
      setError(err instanceof ApiError ? err.message : 'Failed to seed benchmark dataset.')
    }
  }

  // Trigger training
  const handleTrain = async () => {
    setIsTraining(true)
    setError('')
    setStatus('Training model with Scikit-learn on collected samples…')
    try {
      const res = await trainerApi.trainModel(algorithm, `ISL-${algorithm}-v1`)
      setTrainResult(res)
      setStatus(`Training complete! Model Accuracy: ${(res.accuracy * 100).toFixed(1)}%`)
    } catch (err: any) {
      setError(err instanceof ApiError ? err.message : 'Training failed.')
    } finally {
      setIsTraining(false)
    }
  }

  const handleDeleteSample = async (id: string) => {
    try {
      await trainerApi.deleteSample(id)
      await loadSamples()
    } catch (err: any) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete sample.')
    }
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">ML Pipeline & Datasets</p>
          <h1>ISL Dataset & Model Training Studio</h1>
        </div>
        <div className="button-group">
          <button className="button button-outline" type="button" onClick={seedBenchmark}>
            Seed Benchmark Dataset
          </button>
          <button
            className="button button-primary"
            type="button"
            disabled={isTraining || samples.length === 0}
            onClick={handleTrain}
          >
            {isTraining ? 'Training Model…' : 'Train ISL Model'}
          </button>
        </div>
      </div>

      {error && <ErrorState message={error} />}
      {status && <div className="success-state" role="status">{status}</div>}

      <div className="trainer-grid">
        {/* Dataset Capture Panel */}
        <div className="capture-card">
          <h2>Collect Landmark Samples</h2>
          <p>
            Record 21 3D hand coordinates for custom ISL signs directly from your webcam.
          </p>

          <div className="camera-feed-container">
            <video ref={videoRef} playsInline muted className="trainer-video" />
            {!cameraActive && (
              <div className="camera-overlay">
                <button className="button button-primary" onClick={startCamera}>
                  Start Webcam
                </button>
              </div>
            )}
          </div>

          <div className="form" style={{ marginTop: '1rem' }}>
            <label htmlFor="sign-select">Sign Label to Capture</label>
            <select
              id="sign-select"
              value={signLabel}
              onChange={(e) => { setSignLabel(e.target.value); setCustomLabel('') }}
            >
              <option value="Namaste">Namaste</option>
              <option value="Hello">Hello</option>
              <option value="Thank You">Thank You</option>
              <option value="Yes">Yes</option>
              <option value="No">No</option>
              <option value="Help">Help</option>
              <option value="Water">Water</option>
              <option value="Letter A">Letter A</option>
              <option value="Letter B">Letter B</option>
              <option value="Number 1">Number 1</option>
              <option value="Number 2">Number 2</option>
              <option value="Custom">Custom Sign Label…</option>
            </select>

            {signLabel === 'Custom' && (
              <label>
                Custom Sign Name
                <input
                  type="text"
                  placeholder="e.g. Food, Family, Morning"
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                />
              </label>
            )}

            <button
              className="button button-primary button-large"
              type="button"
              disabled={!cameraActive}
              onClick={captureCurrentSample}
            >
              📸 Capture Landmark Sample
            </button>
          </div>
        </div>

        {/* Training Configuration & Results Panel */}
        <div className="training-panel-card">
          <h2>Model Configuration</h2>
          <div className="form">
            <label htmlFor="algo-select">Classification Algorithm</label>
            <select
              id="algo-select"
              value={algorithm}
              onChange={(e) => setAlgorithm(e.target.value)}
            >
              <option value="RandomForest">Random Forest (50 Estimators, Robust)</option>
              <option value="KNN">K-Nearest Neighbors (k=3, Fast)</option>
              <option value="MLP">Multi-Layer Perceptron Neural Net (64x32)</option>
            </select>

            <div className="stats-box">
              <div><span>Total Samples in DB</span><strong>{samples.length}</strong></div>
              <div>
                <span>Unique Classes</span>
                <strong>{new Set(samples.map(s => s.sign_label)).size}</strong>
              </div>
            </div>
          </div>

          {trainResult && (
            <div className="train-metrics-box">
              <h3>Training Evaluation Report</h3>
              <div className="metric-pill">
                <span>Model Accuracy:</span>
                <strong>{(trainResult.accuracy * 100).toFixed(1)}%</strong>
              </div>
              <p>Model ID: <code>{trainResult.model_id}</code></p>
              <h4>Trained Classes ({trainResult.classes.length}):</h4>
              <div className="class-tag-list">
                {trainResult.classes.map(c => (
                  <span key={c} className="class-tag">{c}</span>
                ))}
              </div>
            </div>
          )}

          <h3>Captured Samples Log</h3>
          <div className="samples-table-wrapper">
            <table className="samples-table">
              <thead>
                <tr>
                  <th>Sign Label</th>
                  <th>Source</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {samples.slice(0, 15).map(s => (
                  <tr key={s.id}>
                    <td><strong>{s.sign_label}</strong></td>
                    <td>{s.source}</td>
                    <td>{new Date(s.captured_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                    <td>
                      <button
                        className="button button-quiet button-small"
                        onClick={() => handleDeleteSample(s.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
                {samples.length === 0 && (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center' }}>No samples yet. Seed or capture new samples.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
