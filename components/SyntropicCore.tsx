import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
// @ts-ignore
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { VisualParameters } from '../types';

interface SyntropicCoreProps {
  params: VisualParameters;
}

interface SatelliteData {
  // Keplerian Elements
  a: number;  // Semi-major axis (Orbit Radius)
  e: number;  // Eccentricity
  i: number;  // Inclination (rad)
  om: number; // Longitude of Ascending Node (RAAN) (rad)
  w: number;  // Argument of Periapsis (rad)
  M0: number; // Mean Anomaly at Epoch (rad)
  n: number;  // Mean Motion (Speed)
  
  // Visual Props
  power: number;
  phase: number;
  position: THREE.Vector3; // Cached current position
}

// --- Shaders ---

const earthVert = `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPosition;

void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPosition = -mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
}
`;

const earthFrag = `
uniform vec3 uSunDirection;
uniform vec3 uDayColor;
uniform vec3 uNightColor;
uniform vec3 uAtmosphereColor;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPosition;

void main() {
  vec3 normal = normalize(vNormal);
  vec3 viewDir = normalize(vViewPosition);
  
  // Sun direction is passed in View Space
  float sunOrientation = dot(normal, uSunDirection);
  
  // Day/Night mixing (Terminator)
  float dayMix = smoothstep(-0.25, 0.25, sunOrientation);
  vec3 groundColor = mix(uNightColor, uDayColor, dayMix);
  
  // Atmosphere Fresnel on ground
  float fresnel = pow(1.0 - dot(viewDir, normal), 2.5);
  vec3 atmosphere = uAtmosphereColor * fresnel * (0.1 + 0.6 * dayMix); 
  
  vec3 finalColor = groundColor + atmosphere;
  
  gl_FragColor = vec4(finalColor, 1.0);
}
`;

const atmosVert = `
varying vec3 vNormal;
varying vec3 vViewPosition;

void main() {
  vNormal = normalize(normalMatrix * normal);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPosition = -mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
}
`;

const atmosFrag = `
uniform vec3 uColor;
uniform vec3 uSunDirection;

varying vec3 vNormal;
varying vec3 vViewPosition;

void main() {
  vec3 normal = normalize(vNormal);
  vec3 viewDir = normalize(vViewPosition);
  
  // Calculate rim intensity
  float rim = 1.0 - dot(normal, viewDir);
  rim = pow(rim, 3.0); 
  
  // Directional intensity (more glow on sun side)
  float sunIntensity = max(0.0, dot(normal, uSunDirection));
  float finalAlpha = rim * (0.4 + 0.6 * sunIntensity);
  
  gl_FragColor = vec4(uColor, finalAlpha);
}
`;

// Helper for Color Schemes
const getColors = (scheme: string) => {
    switch(scheme) {
        case 'terra': return { core: 0x2266cc, sat: 0xddddff, line: 0x44aaff, beam: 0x00ff88, orbit: 0x224488, night: 0x020211, atmos: 0x44aaff };
        case 'warm': return { core: 0xaa4400, sat: 0xffaa00, line: 0xff4400, beam: 0xff2200, orbit: 0x552200, night: 0x220500, atmos: 0xff6600 };
        case 'cool': return { core: 0x4488ff, sat: 0xffffff, line: 0x88ccff, beam: 0x00aaff, orbit: 0x113366, night: 0x001133, atmos: 0x88ccff };
        case 'quantum': return { core: 0x6600cc, sat: 0xffd700, line: 0xaa00ff, beam: 0xaa44ff, orbit: 0x440088, night: 0x110022, atmos: 0xaa00ff };
        default: // neon
            return { core: 0x00f0ff, sat: 0xff00cc, line: 0x00ff9d, beam: 0x00f0ff, orbit: 0x004444, night: 0x050510, atmos: 0x00f0ff };
    }
};

const SyntropicCore: React.FC<SyntropicCoreProps> = ({ params }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const frameIdRef = useRef<number>(0);

  // Mesh References
  const satellitesMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const beamsMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const linesMeshRef = useRef<THREE.LineSegments | null>(null);
  const orbitsMeshRef = useRef<THREE.LineSegments | null>(null);
  const coreMeshRef = useRef<THREE.Group | null>(null);
  
  // Simulation Data
  const nodeDataRef = useRef<SatelliteData[]>([]);

  // 1. Initialization
  useEffect(() => {
    if (!containerRef.current) return;

    // Scene Setup
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050505, 0.012);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(60, containerRef.current.clientWidth / containerRef.current.clientHeight, 0.1, 1000);
    camera.position.set(0, 30, 60);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.5;
    controlsRef.current = controls;

    // Lighting
    const sunLight = new THREE.DirectionalLight(0xffffff, 1.5);
    sunLight.position.set(50, 20, 30);
    scene.add(sunLight);
    
    const ambientLight = new THREE.AmbientLight(0x404040, 0.2); 
    scene.add(ambientLight);
    
    // Core glow light (Center Point)
    const pointLight = new THREE.PointLight(0x4488ff, 1.0, 80);
    pointLight.position.set(0, 0, 0);
    scene.add(pointLight);

    // Initial Resize Handler
    const handleResize = () => {
        if (!containerRef.current || !cameraRef.current || !rendererRef.current) return;
        const width = containerRef.current.clientWidth;
        const height = containerRef.current.clientHeight;
        cameraRef.current.aspect = width / height;
        cameraRef.current.updateProjectionMatrix();
        rendererRef.current.setSize(width, height);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (rendererRef.current && containerRef.current) {
        containerRef.current.removeChild(rendererRef.current.domElement);
      }
      cancelAnimationFrame(frameIdRef.current);
    };
  }, []);

  // 2. Geometry & Material Management
  useEffect(() => {
    if (!sceneRef.current) return;
    const scene = sceneRef.current;
    const colors = getColors(params.colorScheme);

    // Cleanup
    if (coreMeshRef.current) scene.remove(coreMeshRef.current);
    if (satellitesMeshRef.current) scene.remove(satellitesMeshRef.current);
    if (beamsMeshRef.current) scene.remove(beamsMeshRef.current);
    if (linesMeshRef.current) scene.remove(linesMeshRef.current);
    if (orbitsMeshRef.current) scene.remove(orbitsMeshRef.current);

    // --- Core (The Earth/Planet) ---
    const coreGroup = new THREE.Group();
    const coreRadius = 6;
    
    // 1. Earth Sphere (Base Planet)
    const earthGeo = new THREE.SphereGeometry(coreRadius, 64, 64);
    const earthMat = new THREE.ShaderMaterial({
        uniforms: {
            uSunDirection: { value: new THREE.Vector3(1, 0, 0) },
            uDayColor: { value: new THREE.Color(colors.core) },
            uNightColor: { value: new THREE.Color(colors.night) },
            uAtmosphereColor: { value: new THREE.Color(colors.atmos) }
        },
        vertexShader: earthVert,
        fragmentShader: earthFrag,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    coreGroup.add(earthMesh);

    // 2. Atmosphere Shell (Glow)
    const atmosGeo = new THREE.SphereGeometry(coreRadius * 1.25, 64, 64);
    const atmosMat = new THREE.ShaderMaterial({
        uniforms: {
            uSunDirection: { value: new THREE.Vector3(1, 0, 0) },
            uColor: { value: new THREE.Color(colors.atmos) }
        },
        vertexShader: atmosVert,
        fragmentShader: atmosFrag,
        side: THREE.FrontSide, // Render outer shell
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false
    });
    const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
    coreGroup.add(atmosMesh);
    
    // 3. Occlusion/Black core to prevent see-through issues if transparency overlaps
    const blackGeo = new THREE.SphereGeometry(coreRadius * 0.99, 32, 32);
    const blackMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    coreGroup.add(new THREE.Mesh(blackGeo, blackMat));

    scene.add(coreGroup);
    coreMeshRef.current = coreGroup;


    // --- Satellites (Probes) ---
    const satGeo = new THREE.TetrahedronGeometry(0.4); 
    const satMat = new THREE.MeshPhongMaterial({ 
        color: colors.sat,
        emissive: colors.sat,
        emissiveIntensity: 0.4,
        flatShading: true
    });
    const satellitesMesh = new THREE.InstancedMesh(satGeo, satMat, params.nodeCount);
    satellitesMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(satellitesMesh);
    satellitesMeshRef.current = satellitesMesh;


    // --- Volumetric Beams (Frustums) ---
    const beamGeo = new THREE.CylinderGeometry(0.02, 1.5, 1.0, 6, 1, true);

    // -- Implemented Falloff Gradient via Vertex Colors --
    const posAttribute = beamGeo.attributes.position;
    const count = posAttribute.count;
    const colorsArr = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
        const y = posAttribute.getY(i); 
        const alpha = (y + 0.5); 
        const intensity = Math.pow(alpha, 2.5);
        colorsArr[i * 3] = intensity;     // R
        colorsArr[i * 3 + 1] = intensity; // G
        colorsArr[i * 3 + 2] = intensity; // B
    }
    beamGeo.setAttribute('color', new THREE.BufferAttribute(colorsArr, 3));

    beamGeo.translate(0, -0.5, 0); 
    beamGeo.rotateX(-Math.PI / 2); // Rotate to point along +Z
    
    const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffffff, 
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexColors: true 
    });
    const beamsMesh = new THREE.InstancedMesh(beamGeo, beamMat, params.nodeCount);
    beamsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    
    const c = new THREE.Color(colors.beam);
    for(let i=0; i<params.nodeCount; i++) {
        beamsMesh.setColorAt(i, c);
    }
    
    scene.add(beamsMesh);
    beamsMeshRef.current = beamsMesh;


    // --- Lines (Network Connections) ---
    const maxConnections = params.nodeCount * 4;
    const lineGeo = new THREE.BufferGeometry();
    const linePositions = new Float32Array(maxConnections * 2 * 3);
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    const lineMat = new THREE.LineBasicMaterial({ 
        color: colors.line, 
        transparent: true, 
        opacity: 0.15,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const linesMesh = new THREE.LineSegments(lineGeo, lineMat);
    scene.add(linesMesh);
    linesMeshRef.current = linesMesh;

    // --- Initialize Orbital Data ---
    const data: SatelliteData[] = [];
    const mu = 50000; 

    for (let i = 0; i < params.nodeCount; i++) {
        const radiusBase = params.networkExpansion; 
        const r = radiusBase * (0.6 + Math.random() * 0.8);
        const a = r;
        const n = Math.sqrt(mu / Math.pow(a, 3)); // Kepler's 3rd Law

        data.push({
            a: a,
            e: Math.random() * 0.15, // Eccentricity
            i: (Math.random() - 0.5) * Math.PI * 1.2, // Inclination (polar-ish)
            om: Math.random() * Math.PI * 2, // RAAN
            w: Math.random() * Math.PI * 2, // Arg of Periapsis
            M0: Math.random() * Math.PI * 2, // Mean anomaly at epoch
            n: n,
            power: 0.2 + Math.random() * 0.8, // Varying power
            phase: Math.random() * Math.PI * 2,
            position: new THREE.Vector3()
        });
    }
    nodeDataRef.current = data;

    // --- Generate Orbit Paths Visuals ---
    const segmentsPerOrbit = 64;
    const orbitPoints = new Float32Array(params.nodeCount * segmentsPerOrbit * 3);
    const orbitIndices: number[] = [];

    const getPos = (a: number, e: number, i: number, om: number, w: number, M: number) => {
        let E = M;
        if (e > 0.05) for(let k=0; k<3; k++) E = M + e * Math.sin(E);

        const P = a * (Math.cos(E) - e);
        const Q = a * Math.sqrt(1 - e*e) * Math.sin(E);
        
        const cosOm = Math.cos(om); const sinOm = Math.sin(om);
        const cosw = Math.cos(w);   const sinw = Math.sin(w);
        const cosi = Math.cos(i);   const sini = Math.sin(i);

        const x = P * (cosOm*cosw - sinOm*sinw*cosi) - Q * (cosOm*sinw + sinOm*cosw*cosi);
        const y = P * (sinOm*cosw + cosOm*sinw*cosi) - Q * (sinOm*sinw - cosOm*cosw*cosi);
        const z = P * (sinw*sini) + Q * (cosw*sini);
        
        return { x, z, y };
    };

    let vIdx = 0;
    data.forEach((sat) => {
        for(let s=0; s<segmentsPerOrbit; s++) {
            const angle = (s / (segmentsPerOrbit-1)) * Math.PI * 2;
            const pos = getPos(sat.a, sat.e, sat.i, sat.om, sat.w, angle);
            orbitPoints[vIdx * 3] = pos.x;
            orbitPoints[vIdx * 3 + 1] = pos.z; 
            orbitPoints[vIdx * 3 + 2] = pos.y; 
            
            if (s < segmentsPerOrbit - 1) {
                orbitIndices.push(vIdx, vIdx + 1);
            }
            vIdx++;
        }
    });

    const orbitGeo = new THREE.BufferGeometry();
    orbitGeo.setAttribute('position', new THREE.BufferAttribute(orbitPoints, 3));
    orbitGeo.setIndex(orbitIndices);
    const orbitMat = new THREE.LineBasicMaterial({
        color: colors.orbit,
        transparent: true,
        opacity: 0.08,
        blending: THREE.AdditiveBlending
    });
    const orbitsMesh = new THREE.LineSegments(orbitGeo, orbitMat);
    scene.add(orbitsMesh);
    orbitsMeshRef.current = orbitsMesh;


  }, [params.nodeCount, params.colorScheme, params.networkExpansion]); 


  // 3. Animation Loop
  useEffect(() => {
    const animate = (time: number) => {
        frameIdRef.current = requestAnimationFrame(animate);
        const t = time * 0.001;
        const colors = getColors(params.colorScheme);

        if (controlsRef.current) {
            controlsRef.current.update();
            controlsRef.current.autoRotateSpeed = params.orbitSpeed * 0.5;
        }

        // --- Core / Earth Animation & Updates ---
        if (coreMeshRef.current && cameraRef.current) {
            // Earth Rotation
            coreMeshRef.current.rotation.y = t * 0.05;

            // Get Meshes
            const earthMesh = coreMeshRef.current.children[0] as THREE.Mesh;
            const atmosMesh = coreMeshRef.current.children[1] as THREE.Mesh;

            // Calculate Sun Direction in VIEW SPACE for the shaders
            // Light source is at (50, 20, 30) world space.
            const sunWorldDir = new THREE.Vector3(50, 20, 30).normalize();
            // Transform direction to View Space: (ViewMatrix * dir)
            // ViewMatrix is camera.matrixWorldInverse
            const sunViewDir = sunWorldDir.clone().transformDirection(cameraRef.current.matrixWorldInverse);

            // Update Shader Uniforms
            if (earthMesh.material instanceof THREE.ShaderMaterial) {
                earthMesh.material.uniforms.uSunDirection.value.copy(sunViewDir);
            }
            if (atmosMesh.material instanceof THREE.ShaderMaterial) {
                 atmosMesh.material.uniforms.uSunDirection.value.copy(sunViewDir);
            }
        }

        const satellitesMesh = satellitesMeshRef.current;
        const beamsMesh = beamsMeshRef.current;
        const linesMesh = linesMeshRef.current;
        
        if (satellitesMesh && beamsMesh && nodeDataRef.current.length > 0) {
            const dummySat = new THREE.Object3D();
            const dummyBeam = new THREE.Object3D();
            const corePos = new THREE.Vector3(0, 0, 0);
            const positions: THREE.Vector3[] = [];
            const tempColor = new THREE.Color();

            // Update Loop
            nodeDataRef.current.forEach((data, i) => {
                // --- 1. Keplerian Propagation ---
                const M = data.M0 + data.n * t * params.orbitSpeed;
                
                let E = M;
                if (data.e > 0.05) for(let k=0; k<3; k++) E = M + data.e * Math.sin(E);

                const P = data.a * (Math.cos(E) - data.e);
                const Q = data.a * Math.sqrt(1 - data.e*data.e) * Math.sin(E);
                
                const cosOm = Math.cos(data.om); const sinOm = Math.sin(data.om);
                const cosw = Math.cos(data.w);   const sinw = Math.sin(data.w);
                const cosi = Math.cos(data.i);   const sini = Math.sin(data.i);

                const x = P * (cosOm*cosw - sinOm*sinw*cosi) - Q * (cosOm*sinw + sinOm*cosw*cosi);
                const y = P * (sinOm*cosw + cosOm*sinw*cosi) - Q * (sinOm*sinw - cosOm*cosw*cosi);
                const z = P * (sinw*sini) + Q * (cosw*sini);

                // Jitter
                const j = params.coreInstability * 0.5;
                data.position.set(
                    x + (Math.random()-0.5)*j, 
                    z + (Math.random()-0.5)*j, 
                    y + (Math.random()-0.5)*j
                ); 

                // --- 2. Satellite Mesh Update ---
                dummySat.position.copy(data.position);
                dummySat.lookAt(corePos); 
                
                const s = 1 + Math.sin(t * params.pulseRate + data.phase) * 0.2;
                dummySat.scale.set(s, s, s);
                dummySat.updateMatrix();
                satellitesMesh.setMatrixAt(i, dummySat.matrix);

                // --- 3. Beam Mesh Update ---
                const dist = data.position.length();
                const coreRadius = 6;
                const beamLen = Math.max(0.1, dist - coreRadius); 

                dummyBeam.position.copy(data.position);
                dummyBeam.lookAt(corePos);
                
                // Scale Z to match length. X/Y scale controls frustum width.
                dummyBeam.scale.set(1, 1, beamLen); 
                dummyBeam.updateMatrix();
                beamsMesh.setMatrixAt(i, dummyBeam.matrix);

                // Color/Intensity Update based on Power
                // Use AdditiveBlending: darker = transparent
                const pulse = 0.8 + 0.2 * Math.sin(t * 3.0 + data.phase);
                const intensity = data.power * pulse;
                
                tempColor.setHex(colors.beam);
                tempColor.multiplyScalar(intensity); // Modulate brightness/opacity
                beamsMesh.setColorAt(i, tempColor);

                positions.push(data.position);
            });

            satellitesMesh.instanceMatrix.needsUpdate = true;
            beamsMesh.instanceMatrix.needsUpdate = true;
            if (beamsMesh.instanceColor) beamsMesh.instanceColor.needsUpdate = true;

            // --- 4. Lines Update ---
            if (linesMesh) {
                const positionsAttr = linesMesh.geometry.attributes.position as THREE.BufferAttribute;
                const array = positionsAttr.array as Float32Array;
                let idx = 0;
                const connDistSq = params.connectionDistance * params.connectionDistance;
                const windowSize = 20;

                for (let i = 0; i < params.nodeCount; i++) {
                   const start = Math.max(0, i - windowSize);
                   const end = Math.min(params.nodeCount, i + windowSize);
                   
                   for (let j = start; j < end; j++) {
                       if (i === j) continue;
                       const d2 = positions[i].distanceToSquared(positions[j]);
                       if (d2 < connDistSq) {
                           array[idx++] = positions[i].x;
                           array[idx++] = positions[i].y;
                           array[idx++] = positions[i].z;
                           array[idx++] = positions[j].x;
                           array[idx++] = positions[j].y;
                           array[idx++] = positions[j].z;
                           if (idx >= array.length) break;
                       }
                   }
                   if (idx >= array.length) break;
                }
                
                for(let k=idx; k<array.length; k++) array[k] = 0;
                positionsAttr.needsUpdate = true;
                linesMesh.geometry.setDrawRange(0, idx / 3);
            }
        }

        if (rendererRef.current && sceneRef.current && cameraRef.current) {
            rendererRef.current.render(sceneRef.current, cameraRef.current);
        }
    };

    frameIdRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameIdRef.current);
  }, [params.orbitSpeed, params.connectionDistance, params.coreInstability, params.pulseRate, params.nodeCount, params.colorScheme]);

  return (
    <div ref={containerRef} className="w-full h-full relative overflow-hidden bg-black">
      {/* 3D Container */}
      <div className="absolute top-4 right-4 text-xs font-mono text-nexus-400 opacity-70 pointer-events-none z-10 bg-black/50 p-2 rounded border border-nexus-700/50">
         <p className="mb-1 border-b border-nexus-700/50 pb-1 text-nexus-accent">ORBITAL DYNAMICS</p>
         <div className="grid grid-cols-2 gap-x-4 gap-y-1">
             <span>CONSTELLATION:</span> <span className="text-white text-right">{params.nodeCount} UNITS</span>
             <span>ALTITUDE:</span> <span className="text-white text-right">{(params.networkExpansion * 100).toFixed(0)} KM</span>
             <span>INC:</span> <span className="text-white text-right">VAR 98°</span>
             <span>PHASE:</span> <span className="text-white text-right">LOCKED</span>
         </div>
      </div>
    </div>
  );
};

export default SyntropicCore;