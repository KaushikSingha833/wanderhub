"use client";

import React, { Component, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";

interface HubPoint {
  name: string;
  code: string;
  lat: number;
  lon: number;
}

const HUBS: HubPoint[] = [
  { name: "New York", code: "JFK", lat: 40.7128, lon: -74.006 },
  { name: "London", code: "LHR", lat: 51.5072, lon: -0.1276 },
  { name: "Paris", code: "CDG", lat: 48.8566, lon: 2.3522 },
  { name: "Dubai", code: "DXB", lat: 25.2048, lon: 55.2708 },
  { name: "New Delhi", code: "DEL", lat: 28.6139, lon: 77.209 },
  { name: "Singapore", code: "SIN", lat: 1.3521, lon: 103.8198 },
  { name: "Tokyo", code: "HND", lat: 35.6762, lon: 139.6503 },
  { name: "Sydney", code: "SYD", lat: -33.8688, lon: 151.2093 },
];

const ROUTE_PAIRS: [number, number][] = [
  [0, 1], // JFK -> LHR
  [1, 3], // LHR -> DXB
  [2, 4], // CDG -> DEL
  [3, 4], // DXB -> DEL
  [4, 5], // DEL -> SIN
  [5, 6], // SIN -> HND
  [3, 6], // DXB -> HND
  [5, 7], // SIN -> SYD
  [0, 2], // JFK -> CDG
];

const GLOBE_RADIUS = 2.05;

function latLonToVector3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -(radius * Math.sin(phi) * Math.cos(theta)),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

function GlobeScene() {
  const groupRef = useRef<THREE.Group>(null);
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    let active = true;
    let loadedTexture: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.load(
      "/earth-night.jpg",
      (loaded) => {
        if (!active) {
          loaded.dispose();
          return;
        }
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.anisotropy = 4;
        loadedTexture = loaded;
        setTexture(loaded);
      },
      undefined,
      () => {
        // Fallback material renders dark globe cleanly even if texture fails
      }
    );
    return () => {
      active = false;
      loadedTexture?.dispose();
    };
  }, []);

  const hubPositions = useMemo(
    () => HUBS.map((hub) => latLonToVector3(hub.lat, hub.lon, GLOBE_RADIUS + 0.02)),
    []
  );

  const arcGeometries = useMemo(() => {
    return ROUTE_PAIRS.map(([fromIdx, toIdx]) => {
      const start = latLonToVector3(HUBS[fromIdx].lat, HUBS[fromIdx].lon, GLOBE_RADIUS + 0.015);
      const end = latLonToVector3(HUBS[toIdx].lat, HUBS[toIdx].lon, GLOBE_RADIUS + 0.015);
      const distance = start.distanceTo(end);
      const mid = start.clone().add(end).multiplyScalar(0.5);
      mid.normalize().multiplyScalar(GLOBE_RADIUS + 0.25 + distance * 0.16);
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      return new THREE.TubeGeometry(curve, 48, 0.011, 6, false);
    });
  }, []);

  useEffect(() => {
    return () => {
      arcGeometries.forEach((geo) => geo.dispose());
    };
  }, [arcGeometries]);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.08;
    }
  });

  return (
    <group ref={groupRef} rotation={[0.25, -1.6, 0.08]}>
      {/* Earth Core Sphere */}
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS, 64, 64]} />
        <meshStandardMaterial
          key={texture ? "textured" : "fallback"}
          map={texture}
          color={texture ? "#d4f5ea" : "#0b171b"}
          emissive={texture ? "#0f4c3a" : "#06201a"}
          emissiveMap={texture ?? undefined}
          emissiveIntensity={texture ? 0.85 : 0.25}
          roughness={0.75}
          metalness={0.15}
        />
      </mesh>

      {/* Subtle Longitude/Latitude Wireframe */}
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS + 0.01, 24, 18]} />
        <meshBasicMaterial color="#10b981" wireframe transparent opacity={0.05} />
      </mesh>

      {/* Atmospheric Rim Shell */}
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS * 1.07, 48, 48]} />
        <meshBasicMaterial
          color="#10b981"
          transparent
          opacity={0.075}
          side={THREE.BackSide}
        />
      </mesh>

      {/* Flight Arcs */}
      {arcGeometries.map((geometry, idx) => (
        <mesh key={idx} geometry={geometry}>
          <meshBasicMaterial color="#34d399" transparent opacity={0.75} />
        </mesh>
      ))}

      {/* Glowing Hub Beacons */}
      {hubPositions.map((pos, idx) => (
        <group key={HUBS[idx].code} position={pos}>
          <mesh>
            <sphereGeometry args={[0.038, 12, 12]} />
            <meshBasicMaterial color="#6ee7b7" />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.075, 12, 12]} />
            <meshBasicMaterial color="#10b981" transparent opacity={0.28} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

class GlobeErrorBoundary extends Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function GlobeFallback() {
  return (
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden rounded-3xl bg-[#040a0e]">
      <Image
        src="/earth-night.jpg"
        alt="AERO Global Travel Network"
        fill
        className="object-cover opacity-55"
        sizes="(max-width: 768px) 100vw, 600px"
      />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_25%,#05070A_90%)]" />
      <svg viewBox="0 0 600 320" className="relative z-10 w-full h-full opacity-80">
        <path
          d="M 130 120 Q 220 50 300 95 T 450 135"
          fill="none"
          stroke="#34d399"
          strokeWidth="2"
          strokeDasharray="6 6"
        />
        <path
          d="M 300 95 Q 370 110 495 115"
          fill="none"
          stroke="#2dd4bf"
          strokeWidth="1.5"
        />
        <circle cx="130" cy="120" r="4" fill="#34d399" />
        <circle cx="300" cy="95" r="4" fill="#34d399" />
        <circle cx="450" cy="135" r="4" fill="#34d399" />
        <circle cx="495" cy="115" r="4" fill="#34d399" />
      </svg>
    </div>
  );
}

let cachedWebglSupport: boolean | null = null;

function subscribeNoop() {
  return () => {};
}

function getWebglSnapshot(): boolean {
  if (cachedWebglSupport === null) {
    try {
      const canvas = document.createElement("canvas");
      cachedWebglSupport = Boolean(
        window.WebGLRenderingContext &&
          (canvas.getContext("webgl2") || canvas.getContext("webgl"))
      );
    } catch {
      cachedWebglSupport = false;
    }
  }
  return cachedWebglSupport;
}

function getWebglServerSnapshot(): boolean | null {
  return null;
}

/**
 * Interactive 3D Earth-at-Night globe highlighting live global routes and hubs.
 */
export default function EarthGlobe() {
  const webglReady = useSyncExternalStore(
    subscribeNoop,
    getWebglSnapshot,
    getWebglServerSnapshot
  );

  if (webglReady === false) {
    return <GlobeFallback />;
  }

  return (
    <div className="relative w-full h-full min-h-[380px] select-none">
      {/* Ambient Emerald Halo */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="w-72 h-72 md:w-96 md:h-96 rounded-full bg-emerald-500/15 blur-[90px]" />
      </div>

      {webglReady === true ? (
        <GlobeErrorBoundary fallback={<GlobeFallback />}>
          <Canvas
            camera={{ position: [0, 0.3, 5.4], fov: 42 }}
            dpr={[1, 1.75]}
            gl={{ antialias: true, alpha: true }}
            className="cursor-grab active:cursor-grabbing"
          >
            <ambientLight intensity={1.1} />
            <directionalLight position={[5, 3, 5]} intensity={1.6} color="#a7f3d0" />
            <pointLight position={[-6, -3, -4]} intensity={0.8} color="#38bdf8" />
            <GlobeScene />
            <OrbitControls
              enableZoom={false}
              enablePan={false}
              rotateSpeed={0.55}
              minPolarAngle={Math.PI * 0.25}
              maxPolarAngle={Math.PI * 0.75}
            />
          </Canvas>
        </GlobeErrorBoundary>
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <div className="h-56 w-56 rounded-full border border-emerald-500/20 bg-emerald-500/5 animate-pulse" />
        </div>
      )}

      {/* Subtle Hub Legend Pill */}
      <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-zinc-400">
        <span className="inline-flex items-center gap-2 rounded-full bg-zinc-950/80 backdrop-blur-md border border-white/10 px-3 py-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Drag to orbit · 8 Active Hub Corridors
        </span>
        <span className="hidden sm:inline-flex rounded-full bg-zinc-950/80 backdrop-blur-md border border-white/10 px-3 py-1.5 text-emerald-400">
          NDC + Partner Mesh
        </span>
      </div>
    </div>
  );
}
