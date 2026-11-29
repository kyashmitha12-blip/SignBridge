import { Navigate, Route, Routes } from 'react-router-dom'
import { useEffect } from 'react'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AppLayout } from './components/AppLayout'
import { Landing } from './pages/Landing'
import { Login } from './pages/Login'
import { Register } from './pages/Register'
import { Dashboard } from './pages/Dashboard'
import { LiveTranslator } from './pages/Translator'
import { TextToSign } from './pages/TextToSign'
import { Communication } from './pages/Communication'
import { EmergencyPhraseboard } from './pages/Emergency'
import { LearnCurriculum } from './pages/Learn'
import { XRStudio } from './pages/XRStudio'
import { DatasetTrainer } from './pages/Trainer'
import { Phrasebook } from './pages/Phrasebook'
import { Progress } from './pages/Progress'
import { TranslationHistory } from './pages/History'
import { Profile } from './pages/Profile'
import { Settings } from './pages/Settings'
import { AdminManagement } from './pages/Admin'
import './App.css'

function App() {
  useEffect(() => {
    const savedTheme = localStorage.getItem('signbridge_theme') || 'indigo'
    document.documentElement.dataset.theme = savedTheme
  }, [])

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Authenticated Application Shell */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/translator" element={<LiveTranslator />} />
          <Route path="/text-to-sign" element={<TextToSign />} />
          <Route path="/communication" element={<Communication />} />
          <Route path="/emergency" element={<EmergencyPhraseboard />} />
          <Route path="/learn" element={<LearnCurriculum />} />
          <Route path="/xr-studio" element={<XRStudio />} />
          <Route path="/trainer" element={<DatasetTrainer />} />
          <Route path="/phrasebook" element={<Phrasebook />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="/history" element={<TranslationHistory />} />
          <Route path="/admin" element={<AdminManagement />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
