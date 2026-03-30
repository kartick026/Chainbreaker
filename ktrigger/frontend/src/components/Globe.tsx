import { useRef, useMemo, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../store/useStore';

/* ─── Earth Sphere ─── */
function Earth() {
  const meshRef = useRef<THREE.Mesh>(null);
  const wireRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    if (meshRef.current) meshRef.current.rotation.y += delta * 0.03;
    if (wireRef.current) wireRef.current.rotation.y += delta * 0.04;
  });

  return (
    <group>
      {/* Main Earth */}
      <mesh ref={meshRef}>
        <sphereGeometry args={[1, 64, 64]} />
        <meshStandardMaterial color="#1a6fc4" emissive="#0a2a4f" emissiveIntensity={0.2} roughness={0.8} metalness={0.1} />
      </mesh>

      {/* Wireframe overlay */}
      <mesh ref={wireRef}>
        <sphereGeometry args={[1.003, 32, 32]} />
        <meshBasicMaterial color="#00ff7f" wireframe transparent opacity={0.04} />
      </mesh>

      {/* Atmosphere glow */}
      <mesh scale={[1.15, 1.15, 1.15]}>
        <sphereGeometry args={[1, 32, 32]} />
        <shaderMaterial
          transparent
          side={THREE.BackSide}
          vertexShader={`
            varying vec3 vNormal;
            void main() {
              vNormal = normalize(normalMatrix * normal);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            varying vec3 vNormal;
            void main() {
              float intensity = pow(0.65 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.5);
              gl_FragColor = vec4(0.0, 0.6, 1.0, intensity * 0.45);
            }
          `}
        />
      </mesh>

      <GridLines />
    </group>
  );
}

/* ─── Grid Lines using LineSegments (avoids <line> HTML conflict) ─── */
function GridLines() {
  const geometry = useMemo(() => {
    const points: number[] = [];
    const R = 1.005;

    const addCircle = (phi: number) => {
      const segs = 64;
      for (let i = 0; i < segs; i++) {
        const t0 = (i / segs) * Math.PI * 2;
        const t1 = ((i + 1) / segs) * Math.PI * 2;
        points.push(
          R * Math.sin(phi) * Math.cos(t0), R * Math.cos(phi), R * Math.sin(phi) * Math.sin(t0),
          R * Math.sin(phi) * Math.cos(t1), R * Math.cos(phi), R * Math.sin(phi) * Math.sin(t1),
        );
      }
    };

    const addMeridian = (theta: number) => {
      const segs = 32;
      for (let i = 0; i < segs; i++) {
        const p0 = (i / segs) * Math.PI;
        const p1 = ((i + 1) / segs) * Math.PI;
        points.push(
          R * Math.sin(p0) * Math.cos(theta), R * Math.cos(p0), R * Math.sin(p0) * Math.sin(theta),
          R * Math.sin(p1) * Math.cos(theta), R * Math.cos(p1), R * Math.sin(p1) * Math.sin(theta),
        );
      }
    };

    for (let lat = -60; lat <= 60; lat += 30) addCircle((90 - lat) * (Math.PI / 180));
    for (let lon = 0; lon < 360; lon += 30) addMeridian(lon * (Math.PI / 180));

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    return geo;
  }, []);

  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color="#00ff7f" transparent opacity={0.07} />
    </lineSegments>
  );
}

/* ─── HDRZ Altitude Ring ─── */
function HDRZRing({ altitude, color }: { altitude: number; color: string }) {
  const R = 1 + altitude / 6371;

  const geometry = useMemo(() => {
    const points: number[] = [];
    const segs = 128;
    for (let i = 0; i < segs; i++) {
      const t0 = (i / segs) * Math.PI * 2;
      const t1 = ((i + 1) / segs) * Math.PI * 2;
      points.push(
        Math.cos(t0) * R, 0, Math.sin(t0) * R,
        Math.cos(t1) * R, 0, Math.sin(t1) * R,
      );
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    return geo;
  }, [R]);

  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color={color} transparent opacity={0.3} />
    </lineSegments>
  );
}

/* ─── Orbital Debris (Instanced) ─── */
function DebrisField() {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const objects = useStore((s) => s.objects);
  const SCALE = 1 / 6371;

  useEffect(() => {
    if (!meshRef.current) return;
    const dummy = new THREE.Object3D();
    objects.forEach((obj, i) => {
      dummy.position.set(
        obj.position[0] * SCALE,
        obj.position[2] * SCALE,
        obj.position[1] * SCALE,
      );
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(i, dummy.matrix);
      const color = obj.type === 'DEBRIS'
        ? new THREE.Color('#ff453a')
        : obj.type === 'ROCKET_BODY'
          ? new THREE.Color('#ff9f0a')
          : new THREE.Color('#00ff7f');
      meshRef.current!.setColorAt(i, color);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
  }, [objects]);

  useFrame((_, delta) => {
    if (meshRef.current) meshRef.current.rotation.y += delta * 0.008;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, objects.length]}>
      <sphereGeometry args={[0.004, 3, 3]} />
      <meshBasicMaterial transparent opacity={0.85} vertexColors />
    </instancedMesh>
  );
}

/* ─── Collision Debris Cloud ─── */
function DebrisCloud() {
  const pointsRef = useRef<THREE.Points>(null);

  const { positions, colors } = useMemo(() => {
    const count = 600;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const center = new THREE.Vector3(0.7, 0.5, 0.3).normalize().multiplyScalar(1.09);

    for (let i = 0; i < count; i++) {
      const spread = 0.12;
      pos[i * 3] = center.x + (Math.random() - 0.5) * spread;
      pos[i * 3 + 1] = center.y + (Math.random() - 0.5) * spread;
      pos[i * 3 + 2] = center.z + (Math.random() - 0.5) * spread;
      col[i * 3] = 1.0;
      col[i * 3 + 1] = 0.15 + Math.random() * 0.45;
      col[i * 3 + 2] = 0.1;
    }
    return { positions: pos, colors: col };
  }, []);

  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return g;
  }, [positions, colors]);

  useFrame((_, delta) => {
    if (!pointsRef.current) return;
    pointsRef.current.rotation.y += delta * 0.025;
    const pos = pointsRef.current.geometry.attributes.position.array as Float32Array;
    const center = new THREE.Vector3(0.7, 0.5, 0.3).normalize().multiplyScalar(1.09);
    for (let i = 0; i < pos.length; i += 3) {
      const dir = new THREE.Vector3(pos[i] - center.x, pos[i + 1] - center.y, pos[i + 2] - center.z).normalize();
      pos[i] += dir.x * delta * 0.003;
      pos[i + 1] += dir.y * delta * 0.003;
      pos[i + 2] += dir.z * delta * 0.003;
    }
    pointsRef.current.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} geometry={geo}>
      <pointsMaterial
        size={0.009}
        vertexColors
        transparent
        opacity={0.8}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

/* ─── Scene ─── */
export default function Globe() {
  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <Canvas
        camera={{ position: [0, 0.5, 3], fov: 45 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        style={{ background: 'transparent' }}
      >
        <ambientLight intensity={0.4} />
        <directionalLight position={[5, 3, 5]} intensity={1.2} color="#c8d8ff" />
        <pointLight position={[-5, -3, -5]} intensity={0.3} color="#0044ff" />

        <Earth />
        <DebrisField />
        <DebrisCloud />

        <HDRZRing altitude={400} color="#00ff7f" />
        <HDRZRing altitude={550} color="#00fbfb" />
        <HDRZRing altitude={800} color="#ff9f0a" />
        <HDRZRing altitude={1200} color="#ff453a" />

        <Stars radius={60} depth={60} count={3000} factor={3} fade speed={0.5} />
        <OrbitControls
          enableZoom
          enablePan={false}
          minDistance={1.8}
          maxDistance={6}
          autoRotate
          autoRotateSpeed={0.4}
          dampingFactor={0.06}
          enableDamping
        />
      </Canvas>

      {/* Scanline effect */}
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
        <div className="animate-scanline" style={{
          width: '100%',
          height: '2px',
          background: 'linear-gradient(90deg, transparent, rgba(0,251,251,0.12), transparent)',
          position: 'absolute',
        }} />
      </div>
    </div>
  );
}
