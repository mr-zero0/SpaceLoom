import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { DoubleSide, MathUtils, Mesh, ShaderMaterial, Vector3 } from 'three'
import { getBody, registry, rootBody, sceneConfig } from '../../config'
import { scaleRadiusKm } from '../../lib/scale'
import { useSpaceStore } from '../../store/useSpaceStore'
import { navTelemetry, useSim } from './simContext'

const MAX_WELLS = 10
const gridCfg = sceneConfig.spacetimeGrid

const vertexShader = /* glsl */ `
uniform vec3 uWellPos[${MAX_WELLS}];
uniform float uWellWeight[${MAX_WELLS}];
uniform float uWellSoft[${MAX_WELLS}];
uniform int uWellCount;
uniform float uHalfExtent;
uniform float uMaxDepth;
uniform float uNormPhi;

varying vec2 vGridUv;
varying float vWellIntensity;
varying float vEdgeFade;

void main() {
  // PlaneGeometry lives in XY [-1..1]; map it onto the ecliptic XZ plane around (0, 0).
  vec2 localXz = position.xy * uHalfExtent;
  float phi = 0.0;
  for (int i = 0; i < ${MAX_WELLS}; i++) {
    if (i >= uWellCount) break;
    vec2 d = localXz - uWellPos[i].xz;
    float r = sqrt(dot(d, d) + uWellSoft[i] * uWellSoft[i]);
    phi += uWellWeight[i] / r;
  }

  float normalizedPhi = phi / max(uNormPhi, 1e-12);
  float depression = clamp(normalizedPhi, 0.0, 2.2) * uMaxDepth;
  vec3 displaced = vec3(localXz.x, -depression, localXz.y);

  vGridUv = position.xy * 0.5 + 0.5;
  vWellIntensity = clamp(normalizedPhi, 0.0, 1.5);
  float radial = length(position.xy);
  vEdgeFade = 1.0 - smoothstep(0.62, 0.98, radial);

  gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
}
`

const fragmentShader = /* glsl */ `
uniform float uGridLines;
uniform float uOpacity;

varying vec2 vGridUv;
varying float vWellIntensity;
varying float vEdgeFade;

float gridLine(vec2 coord, float width) {
  vec2 deriv = fwidth(coord);
  vec2 grid = abs(fract(coord - 0.5) - 0.5) / max(deriv, vec2(1e-5));
  float line = min(grid.x, grid.y);
  return 1.0 - clamp(line / width, 0.0, 1.0);
}

void main() {
  if (vEdgeFade <= 0.005) discard;

  float major = gridLine(vGridUv * uGridLines, 1.35);
  float minor = gridLine(vGridUv * uGridLines * 4.0, 0.9) * 0.35;
  float lineAlpha = max(major, minor);

  // Subtle equipotential contour rings as gravity deepens.
  float contourCoord = vWellIntensity * 8.0;
  float contour = 1.0 - clamp(abs(fract(contourCoord - 0.5) - 0.5) / max(fwidth(contourCoord), 1e-5) / 1.1, 0.0, 1.0);
  contour *= smoothstep(0.12, 0.45, vWellIntensity) * 0.45;

  float intensity = max(lineAlpha, contour);
  if (intensity <= 0.01) discard;

  vec3 flatSpace = vec3(0.24, 0.52, 0.88);
  vec3 deepWell = vec3(0.95, 0.64, 0.22);
  vec3 color = mix(flatSpace, deepWell, clamp(vWellIntensity * 0.85, 0.0, 1.0));
  float alpha = intensity * vEdgeFade * uOpacity * (0.55 + 0.45 * clamp(vWellIntensity, 0.0, 1.0));

  gl_FragColor = vec4(color, alpha);
}
`

const MAJOR_IDS = ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'] as const

/**
 * Interactive 3D spacetime curvature lattice rendered inside the world frame.
 * Computes relativistic weak-field gravitational potential depression Phi(r) = -Sum(G*M_i / r_i)
 * across the visible orbital neighborhood.
 */
export function SpacetimeGrid() {
  const sim = useSim()
  const camera = useThree((s) => s.camera)
  const spacetimeOpen = useSpaceStore((s) => s.spacetimeOpen)
  const pov = useSpaceStore((s) => s.pov)
  const level = useSpaceStore((s) => s.scaleJumpLevel)
  const meshRef = useRef<Mesh>(null)

  const uniforms = useMemo(
    () => ({
      uWellPos: { value: Array.from({ length: MAX_WELLS }, () => new Vector3()) },
      uWellWeight: { value: new Float32Array(MAX_WELLS) },
      uWellSoft: { value: new Float32Array(MAX_WELLS) },
      uWellCount: { value: 0 },
      uHalfExtent: { value: 10 },
      uMaxDepth: { value: gridCfg.wellDepthScale },
      uNormPhi: { value: 1 },
      uGridLines: { value: 18 },
      uOpacity: { value: 0.58 },
    }),
    [],
  )

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
      }),
    [uniforms],
  )

  useFrame(() => {
    const mesh = meshRef.current
    if (!mesh) return

    const hiddenMode =
      !spacetimeOpen ||
      pov === 'vantage' ||
      navTelemetry.intergalactic ||
      (pov === 'scaleJump' && (level === 'galactic' || level === 'localGroup'))
    mesh.visible = !hiddenMode
    if (hiddenMode) return

    const st = useSpaceStore.getState()
    const focusId =
      st.pov === 'scaleJump' && st.scaleJumpLevel !== 'planetary'
        ? rootBody.id
        : sim.focusId || st.selectedBodyId
    const focusPos = sim.positions.get(focusId) ?? sim.positions.get(rootBody.id)
    if (!focusPos) return

    const focusBody = registry.bodies.some((b) => b.id === focusId) ? getBody(focusId) : rootBody
    const focusRadiusUnits = scaleRadiusKm(focusBody.telemetry.radiusKm, st.scaleMode, sceneConfig)
    const camDist = Math.max(camera.position.length(), focusRadiusUnits * 2)
    const halfExtent = Math.max(camDist * 1.45, focusRadiusUnits * gridCfg.halfExtentScale)

    // Place grid just below the focus orbital plane so it cradles planets rather than bisecting moons awkwardly.
    mesh.position.set(focusPos[0], focusPos[1] - focusRadiusUnits * 0.25, focusPos[2])

    // Collect Sun + planets + focused body (if dwarf/moon) up to MAX_WELLS.
    const wellIds: string[] = []
    for (const id of MAJOR_IDS) {
      if (wellIds.length < MAX_WELLS) wellIds.push(id)
    }
    if (!wellIds.includes(focusBody.id)) {
      wellIds[MAX_WELLS - 1] = focusBody.id
    }

    let count = 0
    let maxCornerPhi = 1e-12
    const solarMassKg = rootBody.telemetry.massKg

    for (let i = 0; i < wellIds.length; i++) {
      const id = wellIds[i]!
      const pos = sim.positions.get(id)
      if (!pos) continue
      const body = getBody(id)
      const rUnits = scaleRadiusKm(body.telemetry.radiusKm, st.scaleMode, sceneConfig)
      const relX = pos[0] - focusPos[0]
      const relY = pos[1] - focusPos[1]
      const relZ = pos[2] - focusPos[2]

      // Skip wells way outside the grid to avoid uniform flattening when zoomed tightly on a planet.
      const distFromFocus = Math.hypot(relX, relZ)
      if (id !== focusBody.id && distFromFocus > halfExtent * 3.5 && focusBody.id !== rootBody.id) continue

      // True gravitational mass weighting, mildly compressed with exponent 0.35 so rocky planets remain visible alongside Jupiter/Sun.
      const massRatio = body.telemetry.massKg / solarMassKg
      const weight = Math.pow(Math.max(massRatio, 1e-12), 0.35)
      const soft = Math.max(rUnits * 1.35, halfExtent * 0.032, gridCfg.softeningMinUnits * 0.02)

      uniforms.uWellPos.value[count]!.set(relX, relY, relZ)
      uniforms.uWellWeight.value[count] = weight
      uniforms.uWellSoft.value[count] = soft
      maxCornerPhi = Math.max(maxCornerPhi, weight / soft)
      count++
    }

    uniforms.uWellCount.value = count
    uniforms.uHalfExtent.value = halfExtent
    uniforms.uNormPhi.value = maxCornerPhi
    uniforms.uMaxDepth.value = Math.min(halfExtent * 0.24, camDist * 0.36) * (gridCfg.wellDepthScale / 2.6)
    uniforms.uGridLines.value = MathUtils.clamp(Math.round(16 + Math.log10(Math.max(halfExtent, 1)) * 2), 14, 24)
  })

  return (
    <mesh ref={meshRef} renderOrder={-2} frustumCulled={false}>
      <planeGeometry args={[2, 2, gridCfg.segments, gridCfg.segments]} />
      <primitive object={material} attach="material" />
    </mesh>
  )
}
