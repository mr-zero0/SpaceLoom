import { useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { AdditiveBlending, Color, DoubleSide, Group, Quaternion, Vector3 } from 'three'
import { galaxiesConfig } from '../../config'
import { galaxyFrame, milkyWayFrame, type DiscFrame } from '../../lib/galaxy'
import { useSpaceStore } from '../../store/useSpaceStore'
import { freeFlightWarp, navTelemetry, useSim } from './simContext'

const { unitsPerKpc, milkyWay } = galaxiesConfig
export const MILKY_WAY_ID = 'milky-way'

export type DiscEntry = {
  id: string
  name: string
  diameter: number
  diameterKpc: number
  distanceKpc: number
  frame: DiscFrame
  color: string
  type: 'spiral' | 'irregular' | 'elliptical'
  note?: string | undefined
}

/** Static: galaxy positions never change on human timescales. Units: kpc x unitsPerKpc, Sun at origin. */
export const LOCAL_GROUP: DiscEntry[] = [
  {
    id: MILKY_WAY_ID,
    name: milkyWay.name,
    diameter: milkyWay.diameterKpc * unitsPerKpc,
    diameterKpc: milkyWay.diameterKpc,
    distanceKpc: milkyWay.sunToCenterKpc,
    frame: milkyWayFrame(milkyWay.sunToCenterKpc, unitsPerKpc),
    color: milkyWay.color,
    type: 'spiral',
    note: 'Our barred spiral home galaxy (~100,000 ly diameter).',
  },
  ...galaxiesConfig.galaxies.map((g) => ({
    id: g.id,
    name: g.name,
    diameter: g.diameterKpc * unitsPerKpc,
    diameterKpc: g.diameterKpc,
    distanceKpc: g.distanceKpc,
    frame: galaxyFrame(g, unitsPerKpc),
    color: g.color,
    type: g.type,
    note: g.note,
  })),
]

export function localGroupFocus(id: string | null, out: Vector3): Vector3 {
  const e = LOCAL_GROUP.find((d) => d.id === id)
  return e ? out.copy(e.frame.position) : out.set(0, 0, 0)
}

const vertex = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }
`
const fragment = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform vec3 uColor;
  uniform float uMode; // 0 = irregular, 1 = spiral, 2 = elliptical
  uniform float uSeed;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p = p * 2.04 + vec2(13.7, 7.3);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    #include <logdepthbuf_fragment>
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    float th = atan(p.y, p.x);
    float n1 = fbm(p * 4.5 + uSeed);
    float n2 = fbm(p * 11.0 - uSeed * 1.7);

    float edge = smoothstep(1.0, 0.62, r);
    float disc = exp(-r * 2.6) * edge;

    // Logarithmic spiral arms + dark dust lane filaments + hot blue star-forming H-II knots
    float spiralCoord = 2.0 * (th - log(r + 0.045) * 2.9 + (n1 - 0.5) * 0.9);
    float arms = 0.35 + 0.65 * pow(0.5 + 0.5 * cos(spiralCoord), 1.6);
    float dust = 1.0 - 0.55 * smoothstep(0.35, 0.8, n2) * smoothstep(0.06, 0.35, r) * (1.0 - r);
    float knots = pow(max(0.0, 0.5 + 0.5 * cos(spiralCoord)), 3.0) * smoothstep(0.58, 0.88, n2) * smoothstep(0.08, 0.5, r);

    // Core bulge: warm K/M giant golden center
    float corePower = uMode > 1.5 ? 24.0 : 58.0;
    float bulge = exp(-r * r * corePower) * (uMode > 1.5 ? 1.55 : 1.35);
    float bar = uMode > 0.5 && uMode < 1.5 ? exp(-abs(p.y * 4.5 - p.x * 1.1) - r * 5.2) * 0.45 : 0.0;

    float irregular = exp(-r * 2.0) * (0.45 + 0.85 * n1) * edge + knots * 0.5;
    float elliptical = (exp(-r * 3.1) * 1.2 + bulge) * edge * (0.85 + 0.15 * n1);
    float spiral = (disc * arms * dust * (0.85 + 0.45 * n1) + bulge + bar + knots * 0.55);

    float density = uMode < 0.5 ? irregular : (uMode < 1.5 ? spiral : elliptical);

    vec3 coreTint = mix(uColor, vec3(1.0, 0.86, 0.64), clamp(bulge, 0.0, 0.8));
    vec3 armTint = mix(coreTint, vec3(0.62, 0.80, 1.0), clamp(arms * r * 1.4, 0.0, 0.65));
    // Warm pink/ruby H-alpha regions speckled inside star-forming spiral knots
    vec3 col = armTint * density + vec3(0.95, 0.42, 0.62) * knots * 0.42;
    float alpha = clamp(density * 1.35, 0.0, 1.0);

    gl_FragColor = vec4(col * alpha, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const Z = new Vector3(0, 0, 1)

function galaxyMode(type: DiscEntry['type']): number {
  if (type === 'irregular') return 0
  if (type === 'spiral') return 1
  return 2
}

function Disc({ entry, seed }: { entry: DiscEntry; seed: number }) {
  const uniforms = useMemo(
    () => ({
      uColor: { value: new Color(entry.color) },
      uMode: { value: galaxyMode(entry.type) },
      uSeed: { value: seed },
    }),
    [entry, seed],
  )
  const quaternion = useMemo(() => new Quaternion().setFromUnitVectors(Z, entry.frame.normal), [entry])
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    const st = useSpaceStore.getState()
    if (st.pov === 'freeFlight') {
      freeFlightWarp.kind = 'galaxy'
      freeFlightWarp.id = entry.id
      freeFlightWarp.nonce += 1
      st.setGalaxyFocus(entry.id)
    } else {
      st.setGalaxyFocus(entry.id)
    }
  }
  return (
    <mesh position={entry.frame.position} quaternion={quaternion} onClick={onClick}>
      <planeGeometry args={[entry.diameter, entry.diameter]} />
      <shaderMaterial
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={uniforms}
        side={DoubleSide}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </mesh>
  )
}

/** Milky Way + Magellanic Clouds + Andromeda + Triangulum + extragalactic landmarks at their real NED/SIMBAD coordinates. */
export function LocalGroup() {
  const sim = useSim()
  const pov = useSpaceStore((s) => s.pov)
  const level = useSpaceStore((s) => s.scaleJumpLevel)
  const ref = useRef<Group>(null)

  const localGroupMode = pov === 'scaleJump' && level === 'localGroup'
  const visible = localGroupMode || (pov === 'freeFlight' && navTelemetry.intergalactic)

  useFrame(() => {
    const g = ref.current
    if (!g) return
    const st = useSpaceStore.getState()
    const show = (st.pov === 'scaleJump' && st.scaleJumpLevel === 'localGroup') || (st.pov === 'freeFlight' && navTelemetry.intergalactic)
    g.visible = show
    if (show) g.position.copy(sim.localGroupFocus).negate()
  })

  if (!visible && pov !== 'freeFlight') return null

  return (
    <group ref={ref} visible={visible}>
      {LOCAL_GROUP.map((e, idx) => (
        <Disc key={e.id} entry={e} seed={idx * 7.13 + 1.5} />
      ))}
    </group>
  )
}
