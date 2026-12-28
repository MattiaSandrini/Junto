import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'

function PlaceholderJoint() {
  return (
    <group>
      {/* stylized revolute joint: cylinder along local Z + rotation ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.55, 40]} />
        <meshStandardMaterial color="#ff8a3d" roughness={0.35} metalness={0.15} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.3, 0.035, 16, 48]} />
        <meshStandardMaterial color="#ffd166" roughness={0.4} metalness={0.1} />
      </mesh>
    </group>
  )
}

function Scene() {
  return (
    <>
      <color attach="background" args={['#101216']} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[4, 6, 3]} intensity={1.6} />
      <gridHelper args={[12, 24, '#3a3f4b', '#22262e']} />
      <PlaceholderJoint />
      <OrbitControls makeDefault />
    </>
  )
}

export default function App() {
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-name">Junto</span>
          <span className="brand-sub">Denavit–Hartenberg lab</span>
        </div>
        <span className="chip">M0 · math core</span>
      </header>
      <main className="viewport">
        <Canvas camera={{ position: [2.6, 2.0, 3.2], fov: 42 }}>
          <Scene />
        </Canvas>
        <div className="overlay">
          <h1>Build it. Frame it. Read the table.</h1>
          <p>
            A hands-on lab for the Denavit–Hartenberg convention. The robot builder and
            the frames lab are on the way — the kinematics core is in place.
          </p>
        </div>
      </main>
    </div>
  )
}
