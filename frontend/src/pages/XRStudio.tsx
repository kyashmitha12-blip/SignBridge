import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

interface SignPose {
  name: string
  description: string
  poseCategory: 'Validated Manual Sign' | 'Kinematic Approximation'
  // Finger curl angles [0 = fully extended, 1 = fully curled/folded]
  thumbCurl: number
  indexCurl: number
  middleCurl: number
  ringCurl: number
  pinkyCurl: number
  thumbSpread: number
  wristPitch: number
  wristYaw: number
}

const SIGN_POSES: Record<string, SignPose> = {
  'Namaste': {
    name: 'Namaste',
    poseCategory: 'Kinematic Approximation',
    description: 'Single-hand prayer position. Note: Conversational ISL Namaste uses both palms joined together near the chest.',
    thumbCurl: 0.0, indexCurl: 0.0, middleCurl: 0.0, ringCurl: 0.0, pinkyCurl: 0.0,
    thumbSpread: 0.2, wristPitch: 0.0, wristYaw: 0.0
  },
  'Hello': {
    name: 'Hello',
    poseCategory: 'Validated Manual Sign',
    description: 'Open hand with fingers extended waving gently.',
    thumbCurl: 0.0, indexCurl: 0.0, middleCurl: 0.0, ringCurl: 0.0, pinkyCurl: 0.0,
    thumbSpread: 0.6, wristPitch: -0.2, wristYaw: 0.2
  },
  'Thank You': {
    name: 'Thank You',
    poseCategory: 'Kinematic Approximation',
    description: 'Flat palm moving forward from touching chin (static end posture shown).',
    thumbCurl: 0.1, indexCurl: 0.0, middleCurl: 0.0, ringCurl: 0.0, pinkyCurl: 0.0,
    thumbSpread: 0.1, wristPitch: -0.4, wristYaw: 0.0
  },
  'Yes': {
    name: 'Yes',
    poseCategory: 'Validated Manual Sign',
    description: 'Closed fist with thumb across fingers nodding up and down.',
    thumbCurl: 0.8, indexCurl: 1.0, middleCurl: 1.0, ringCurl: 1.0, pinkyCurl: 1.0,
    thumbSpread: 0.0, wristPitch: 0.3, wristYaw: 0.0
  },
  'No': {
    name: 'No',
    poseCategory: 'Validated Manual Sign',
    description: 'Index and middle fingers snapping firmly against the thumb.',
    thumbCurl: 0.4, indexCurl: 0.6, middleCurl: 0.6, ringCurl: 1.0, pinkyCurl: 1.0,
    thumbSpread: 0.2, wristPitch: 0.0, wristYaw: 0.0
  },
  'Water': {
    name: 'Water (W-Handshape)',
    poseCategory: 'Validated Manual Sign',
    description: 'Index, middle, and ring fingers extended upward forming letter W.',
    thumbCurl: 0.8, indexCurl: 0.0, middleCurl: 0.0, ringCurl: 0.0, pinkyCurl: 0.9,
    thumbSpread: 0.4, wristPitch: -0.1, wristYaw: 0.0
  },
  'Letter A': {
    name: 'Letter A',
    poseCategory: 'Validated Manual Sign',
    description: 'Closed fist with thumb resting alongside index finger.',
    thumbCurl: 0.1, indexCurl: 1.0, middleCurl: 1.0, ringCurl: 1.0, pinkyCurl: 1.0,
    thumbSpread: 0.1, wristPitch: 0.0, wristYaw: 0.0
  },
  'Letter B': {
    name: 'Letter B',
    poseCategory: 'Validated Manual Sign',
    description: 'Four vertical fingers held tightly together, thumb folded over palm.',
    thumbCurl: 0.9, indexCurl: 0.0, middleCurl: 0.0, ringCurl: 0.0, pinkyCurl: 0.0,
    thumbSpread: 0.0, wristPitch: 0.0, wristYaw: 0.0
  },
  'Letter L': {
    name: 'Letter L',
    poseCategory: 'Validated Manual Sign',
    description: 'Index finger pointing up and thumb extended at 90 degrees.',
    thumbCurl: 0.0, indexCurl: 0.0, middleCurl: 1.0, ringCurl: 1.0, pinkyCurl: 1.0,
    thumbSpread: 1.0, wristPitch: 0.0, wristYaw: 0.0
  },
  'Number 1': {
    name: 'Number 1',
    poseCategory: 'Validated Manual Sign',
    description: 'Index finger extended straight up, all other fingers closed in fist.',
    thumbCurl: 0.8, indexCurl: 0.0, middleCurl: 1.0, ringCurl: 1.0, pinkyCurl: 1.0,
    thumbSpread: 0.1, wristPitch: 0.0, wristYaw: 0.0
  },
  'Number 2': {
    name: 'Number 2 / Letter V',
    poseCategory: 'Validated Manual Sign',
    description: 'Index and middle fingers extended apart in V-formation.',
    thumbCurl: 0.9, indexCurl: 0.0, middleCurl: 0.0, ringCurl: 1.0, pinkyCurl: 1.0,
    thumbSpread: 0.5, wristPitch: 0.0, wristYaw: 0.0
  },
  'Number 5': {
    name: 'Number 5',
    poseCategory: 'Validated Manual Sign',
    description: 'All five fingers spread open wide.',
    thumbCurl: 0.0, indexCurl: 0.0, middleCurl: 0.0, ringCurl: 0.0, pinkyCurl: 0.0,
    thumbSpread: 0.9, wristPitch: 0.0, wristYaw: 0.0
  }
}

export function XRStudio() {
  const mountRef = useRef<HTMLDivElement>(null)
  const [selectedPoseKey, setSelectedPoseKey] = useState<string>('Namaste')
  const [showJoints, setShowJoints] = useState(true)
  const [autoRotate, setAutoRotate] = useState(false)
  const sceneRef = useRef<any>(null)

  useEffect(() => {
    if (!mountRef.current) return

    const container = mountRef.current
    const width = container.clientWidth || 600
    const height = 480

    // 1. Scene, Camera, Renderer
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x0f172a)

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000)
    camera.position.set(0, 0, 7.5)

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(window.devicePixelRatio)
    renderer.shadowMap.enabled = true
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    // 2. Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7)
    scene.add(ambientLight)

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.2)
    directionalLight.position.set(5, 10, 7)
    directionalLight.castShadow = true
    scene.add(directionalLight)

    const fillLight = new THREE.DirectionalLight(0x38bdf8, 0.6)
    fillLight.position.set(-5, -2, 3)
    scene.add(fillLight)

    // 3. Hand Group
    const handGroup = new THREE.Group()
    scene.add(handGroup)

    // Palm base mesh
    const skinMaterial = new THREE.MeshStandardMaterial({
      color: 0xdeb887,
      roughness: 0.4,
      metalness: 0.1,
    })
    const jointMaterial = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      roughness: 0.2,
    })

    const palmGeo = new THREE.BoxGeometry(1.6, 1.8, 0.45)
    const palmMesh = new THREE.Mesh(palmGeo, skinMaterial)
    palmMesh.position.y = 0.2
    handGroup.add(palmMesh)

    // Wrist
    const wristGeo = new THREE.CylinderGeometry(0.55, 0.6, 0.8, 16)
    const wristMesh = new THREE.Mesh(wristGeo, skinMaterial)
    wristMesh.position.y = -1.1
    handGroup.add(wristMesh)

    // Construct 5 fingers with articulated phalanx segments
    const fingers: Array<{
      name: string
      baseX: number
      baseY: number
      joints: THREE.Group[]
      markers: THREE.Mesh[]
    }> = []

    const fingerConfigs = [
      { name: 'thumb', baseX: -0.9, baseY: -0.1, length: 0.65, count: 2 },
      { name: 'index', baseX: -0.55, baseY: 1.1, length: 0.75, count: 3 },
      { name: 'middle', baseX: -0.15, baseY: 1.2, length: 0.85, count: 3 },
      { name: 'ring', baseX: 0.25, baseY: 1.1, length: 0.75, count: 3 },
      { name: 'pinky', baseX: 0.65, baseY: 0.95, length: 0.6, count: 3 },
    ]

    fingerConfigs.forEach(cfg => {
      let currentParent: THREE.Group = handGroup
      const jointGroups: THREE.Group[] = []
      const markers: THREE.Mesh[] = []

      let posX = cfg.baseX
      let posY = cfg.baseY

      for (let j = 0; j < cfg.count; j++) {
        const jointGroup = new THREE.Group()
        jointGroup.position.set(posX, posY, 0)
        currentParent.add(jointGroup)
        jointGroups.push(jointGroup)

        // Joint marker ball
        const jointBall = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), jointMaterial)
        jointGroup.add(jointBall)
        markers.push(jointBall)

        // Phalanx bone cylinder
        const segLen = cfg.length * (j === 0 ? 1 : 0.85)
        const boneMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.13, segLen, 12),
          skinMaterial
        )
        boneMesh.position.y = segLen / 2
        jointGroup.add(boneMesh)

        // Setup for child joint
        currentParent = jointGroup
        posX = 0
        posY = segLen
      }

      // Fingertip marker
      const tipBall = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), jointMaterial)
      tipBall.position.set(0, cfg.length * 0.8, 0)
      currentParent.add(tipBall)
      markers.push(tipBall)

      fingers.push({
        name: cfg.name,
        baseX: cfg.baseX,
        baseY: cfg.baseY,
        joints: jointGroups,
        markers
      })
    })

    // Mouse drag interaction for 3D rotation
    let isDragging = false
    let prevMouseX = 0
    let prevMouseY = 0

    const onMouseDown = (e: MouseEvent) => {
      isDragging = true
      prevMouseX = e.clientX
      prevMouseY = e.clientY
    }

    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging) return
      const deltaX = e.clientX - prevMouseX
      const deltaY = e.clientY - prevMouseY
      handGroup.rotation.y += deltaX * 0.01
      handGroup.rotation.x += deltaY * 0.01
      prevMouseX = e.clientX
      prevMouseY = e.clientY
    }

    const onMouseUp = () => { isDragging = false }

    const dom = renderer.domElement
    dom.addEventListener('mousedown', onMouseDown)
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)

    sceneRef.current = {
      handGroup,
      fingers,
      renderer,
      camera,
      scene
    }

    // Animation Render Loop
    let animId: number
    const animate = () => {
      animId = requestAnimationFrame(animate)

      if (autoRotate) {
        handGroup.rotation.y += 0.008
      }

      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(animId)
      dom.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      renderer.dispose()
    }
  }, [autoRotate])

  // Update finger angles when pose changes
  useEffect(() => {
    if (!sceneRef.current) return
    const { fingers, handGroup } = sceneRef.current
    const pose = SIGN_POSES[selectedPoseKey] || SIGN_POSES['Namaste']
    const targetRotations: THREE.Euler[][] = []

    fingers.forEach((finger: any) => {
      let curl = 0
      let spread = 0
      const fingerTargets: THREE.Euler[] = finger.joints.map(() => new THREE.Euler())

      if (finger.name === 'thumb') {
        curl = pose.thumbCurl
        spread = pose.thumbSpread
        fingerTargets[0].z = -spread
        fingerTargets[0].x = curl * 1.2
        if (fingerTargets[1]) fingerTargets[1].x = curl * 1.4
      } else {
        if (finger.name === 'index') curl = pose.indexCurl
        if (finger.name === 'middle') curl = pose.middleCurl
        if (finger.name === 'ring') curl = pose.ringCurl
        if (finger.name === 'pinky') curl = pose.pinkyCurl

        fingerTargets.forEach((target, idx) => {
          target.x = curl * (idx === 0 ? 1.3 : 1.4)
        })
      }

      finger.markers.forEach((m: THREE.Mesh) => {
        m.visible = showJoints
      })
      targetRotations.push(fingerTargets)
    })

    const startRotations = fingers.map((finger: any) =>
      finger.joints.map((joint: THREE.Group) => joint.rotation.clone())
    )
    const startYaw = handGroup.rotation.z
    const startedAt = performance.now()
    let frameId = 0
    const animatePose = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / 260)
      const eased = 1 - Math.pow(1 - progress, 3)

      fingers.forEach((finger: any, fingerIndex: number) => {
        finger.joints.forEach((joint: THREE.Group, jointIndex: number) => {
          const from = startRotations[fingerIndex][jointIndex]
          const to = targetRotations[fingerIndex][jointIndex]
          joint.rotation.set(
            from.x + (to.x - from.x) * eased,
            from.y + (to.y - from.y) * eased,
            from.z + (to.z - from.z) * eased
          )
        })
      })
      handGroup.rotation.z = startYaw + (pose.wristYaw - startYaw) * eased

      if (progress < 1) frameId = requestAnimationFrame(animatePose)
    }

    frameId = requestAnimationFrame(animatePose)
    return () => cancelAnimationFrame(frameId)
  }, [selectedPoseKey, showJoints])

  const activePose = SIGN_POSES[selectedPoseKey] || SIGN_POSES['Namaste']

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Spatial 3D Demonstrations</p>
          <h1>XR Learning Studio</h1>
        </div>
        <div className="button-group">
          <button
            className={`button ${showJoints ? 'button-primary' : 'button-outline'}`}
            type="button"
            onClick={() => setShowJoints(prev => !prev)}
          >
            {showJoints ? 'Joint Highlights: ON' : 'Joint Highlights: OFF'}
          </button>
          <button
            className={`button ${autoRotate ? 'button-primary' : 'button-outline'}`}
            type="button"
            onClick={() => setAutoRotate(prev => !prev)}
          >
            {autoRotate ? 'Auto Orbit: ON' : 'Auto Orbit: OFF'}
          </button>
        </div>
      </div>

      <div className="xr-studio-layout">
        {/* 3D Canvas Viewport */}
        <div className="xr-canvas-card">
          <div ref={mountRef} className="webgl-container" />
          <div className="xr-overlay-controls">
            <span>🖱️ Drag to rotate 360° • Scroll to zoom</span>
            <div className="xr-pose-badge">{activePose.name}</div>
          </div>
        </div>

        {/* Sign Poses Selector */}
        <div className="xr-control-panel">
          <h2>ISL 3D Sign Poses</h2>
          <p>Select an Indian Sign Language handshape to inspect its 3D finger kinematics and joint angles:</p>

          <div className="xr-pose-grid">
            {Object.keys(SIGN_POSES).map(key => (
              <button
                key={key}
                type="button"
                className={`xr-pose-button ${selectedPoseKey === key ? 'active' : ''}`}
                onClick={() => setSelectedPoseKey(key)}
              >
                <strong>{key}</strong>
              </button>
            ))}
          </div>

          <div className="xr-pose-details">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <h3 style={{ margin: 0 }}>{activePose.name}</h3>
              <span className={`badge ${activePose.poseCategory === 'Validated Manual Sign' ? 'badge-accent' : ''}`}>
                {activePose.poseCategory}
              </span>
            </div>
            <p>{activePose.description}</p>
            <div className="xr-specs">
              <div><span>Thumb Curl</span><strong>{Math.round(activePose.thumbCurl * 100)}%</strong></div>
              <div><span>Index Curl</span><strong>{Math.round(activePose.indexCurl * 100)}%</strong></div>
              <div><span>Middle Curl</span><strong>{Math.round(activePose.middleCurl * 100)}%</strong></div>
              <div><span>Ring Curl</span><strong>{Math.round(activePose.ringCurl * 100)}%</strong></div>
              <div><span>Pinky Curl</span><strong>{Math.round(activePose.pinkyCurl * 100)}%</strong></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
