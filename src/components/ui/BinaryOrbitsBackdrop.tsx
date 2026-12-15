import { useEffect, useRef } from 'react'
import { landingConfig } from '../../config'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import {
  STAR_FLOATS_PER_VERTEX,
  buildGalaxyStarBuffer,
  galaxyDiscSpanPx,
  hexToRgbNorm,
  screenToGalaxyDisc,
} from '../../lib/binaryOrbits'

const MAX_RIPPLES = 4
const RIPPLE_LIFETIME_SEC = 2.6

const BG_VERTEX_SHADER = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`

const BG_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform vec2 uCenterPx;
uniform float uDiscSpan;
uniform float uCosTilt;
uniform float uSinTilt;
uniform float uCosRoll;
uniform float uSinRoll;
uniform float uArms;
uniform float uTwist;
uniform float uArmStrength;
uniform float uDust;
uniform float uCore;
uniform float uCoreSize;
uniform float uInnerVoid;
uniform float uGlow;
uniform float uIntensity;
uniform vec3 uBgColor;
uniform vec3 uArmColor;
uniform vec3 uCoreColor;
uniform vec3 uRipples[4];
uniform float uRippleStrength;

void main() {
  vec2 pixel = vec2(vUv.x * uResolution.x, (1.0 - vUv.y) * uResolution.y);
  float sx = (pixel.x - uCenterPx.x) / max(uDiscSpan, 1.0);
  float sy = (uCenterPx.y - pixel.y) / max(uDiscSpan, 1.0);

  float ux = sx * uCosRoll + sy * uSinRoll;
  float uy = -sx * uSinRoll + sy * uCosRoll;

  float denom = uCosTilt - uy * uSinTilt * 0.36;
  vec3 col = uBgColor;

  if (abs(denom) > 0.05) {
    float dy = uy / denom;
    float persp = 1.0 / (1.0 + dy * uSinTilt * 0.36);
    if (persp > 0.12) {
      float dx = ux / persp;
      float r = length(vec2(dx, dy));
      if (r < 2.2) {
        float angle = atan(dy, dx);
        float voidMask = uInnerVoid > 0.001 ? smoothstep(uInnerVoid * 0.8, uInnerVoid * 1.18, r) : 1.0;

        float coreR = max(uCoreSize, 0.015);
        float bulge = exp(-pow(r / coreR, 1.35)) * uCore * 0.36 * voidMask;
        float halo = exp(-r * 2.4) * uGlow * 0.14 * voidMask;

        float wavePhase = uArms * (angle - uTwist * log(1.0 + r * 8.5));
        float armRidge = pow(0.5 + 0.5 * cos(wavePhase), 3.0) * uArmStrength;
        float discBand = smoothstep(coreR * 0.45, coreR * 2.0, r) * exp(-r * 2.1) * voidMask;
        float nebula = armRidge * discBand * (0.28 + uGlow * 0.24);

        float dustWave = pow(max(0.0, -sin(wavePhase + 0.35)), 2.4) * uDust;
        float dustMask = 1.0 - dustWave * discBand * 0.82;

        vec3 bulgeCol = mix(uCoreColor, vec3(1.0, 0.98, 0.95), clamp(bulge * 1.4, 0.0, 0.85));
        vec3 armMix = mix(uCoreColor, uArmColor, smoothstep(coreR * 1.0, 0.52, r));

        float rippleGlow = 0.0;
        for (int i = 0; i < 4; i++) {
          float age = uRipples[i].z;
          if (age > 0.0 && age < ${RIPPLE_LIFETIME_SEC.toFixed(1)}) {
            float ringR = age * 0.52;
            float distR = length(vec2(dx, dy) - uRipples[i].xy);
            float fade = 1.0 - age / ${RIPPLE_LIFETIME_SEC.toFixed(1)};
            rippleGlow += exp(-pow((distR - ringR) / 0.045, 2.0)) * fade * 0.06 * uRippleStrength;
          }
        }

        vec3 light = (bulgeCol * bulge + armMix * (halo + nebula) + mix(uArmColor, vec3(1.0), 0.35) * rippleGlow) * dustMask;
        col += light * uIntensity;
      }
    }
  }

  fragColor = vec4(col, 1.0);
}
`

const STAR_VERTEX_SHADER = `#version 300 es
precision highp float;

in float aRadius;
in float aAngle;
in float aScatter;
in float aHeight;
in float aSeed;

uniform vec2 uResolution;
uniform vec2 uCenterNdc;
uniform float uDiscSpan;
uniform float uDpr;
uniform float uTime;
uniform float uSpeed;
uniform float uArms;
uniform float uTwist;
uniform float uArmStrength;
uniform float uDust;
uniform float uCore;
uniform float uCoreSize;
uniform float uThickness;
uniform float uCosTilt;
uniform float uSinTilt;
uniform float uCosRoll;
uniform float uSinRoll;
uniform float uStarSize;
uniform float uSparkle;
uniform float uTwinkle;
uniform float uDepth;
uniform float uGlow;
uniform float uIntensity;
uniform vec3 uArmColor;
uniform vec3 uCoreColor;
uniform vec2 uPointer;
uniform vec2 uPointerVel;
uniform float uPointerActive;
uniform float uWakeStrength;
uniform float uHoverBoost;
uniform vec3 uRipples[4];
uniform float uRippleStrength;

out vec3 vColor;
out float vAlpha;
out float vSparkle;

void main() {
  float r = aRadius;
  float omega = uSpeed * 0.22 / pow(max(r, 0.075), 0.72);
  float hoverRate = 1.0 + uPointerActive * uHoverBoost * 0.35;
  float theta = aAngle + uTime * omega * hoverRate;

  float spiralAngle = uTwist * log(1.0 + r * 8.5);
  float coreFade = smoothstep(uCoreSize * 0.45, uCoreSize * 2.1, r);

  // Density-wave compression: stars slow & crowd as they stream across the stationary spiral arms.
  float wavePhase0 = uArms * (theta - spiralAngle);
  theta -= 0.42 * uArmStrength * sin(wavePhase0) * coreFade;
  float scatterSpread = mix(0.65, 0.16, uArmStrength * coreFade * (0.5 + 0.5 * cos(wavePhase0)));
  theta += aScatter * scatterSpread * (0.45 + r * 0.3);

  vec2 p = vec2(cos(theta), sin(theta)) * r;

  // Hover wake: sweep pointer gathers nearby stars into a gentle trailing arc.
  float wakeGlow = 0.0;
  if (uPointerActive > 0.01 && uWakeStrength > 0.001) {
    vec2 dPtr = p - uPointer;
    float d2 = dot(dPtr, dPtr);
    float influence = exp(-d2 * 24.0) * uPointerActive * uWakeStrength;
    vec2 tangent = normalize(vec2(-p.y, p.x) + vec2(1e-4, 0.0));
    vec2 driftDir = normalize(uPointerVel * 0.7 + tangent * 0.3 + vec2(1e-4, 0.0));
    p -= dPtr * min(0.32, influence * 0.22);
    p += driftDir * influence * 0.025;
    wakeGlow = influence;
  }

  // Click ripple: expanding ring galaxy density wave.
  float rippleGlow = 0.0;
  for (int i = 0; i < 4; i++) {
    float age = uRipples[i].z;
    if (age > 0.0 && age < ${RIPPLE_LIFETIME_SEC.toFixed(1)}) {
      float ringR = age * 0.52;
      vec2 dRip = p - uRipples[i].xy;
      float distR = length(dRip);
      float fade = 1.0 - age / ${RIPPLE_LIFETIME_SEC.toFixed(1)};
      float band = exp(-pow((distR - ringR) / 0.055, 2.0)) * fade;
      p += (dRip / max(distR, 1e-4)) * band * 0.028 * uRippleStrength;
      rippleGlow += band * uRippleStrength;
    }
  }

  float finalWave = uArms * (theta - spiralAngle);
  float onArm = pow(0.5 + 0.5 * cos(finalWave), 3.2);
  float dustLane = pow(max(0.0, -sin(finalWave + 0.35)), 2.4) * uDust * coreFade;

  float zOff = aHeight * uThickness * (1.45 - 0.75 * r);
  float x1 = p.x;
  float y1 = p.y * uCosTilt - zOff * uSinTilt;
  float zCam = -(p.y * uSinTilt + zOff * uCosTilt);
  float persp = 1.0 / max(0.35, 1.0 - zCam * 0.36);

  float x2 = x1 * uCosRoll - y1 * uSinRoll;
  float y2 = x1 * uSinRoll + y1 * uCosRoll;

  vec2 offsetPx = vec2(x2, y2) * persp * uDiscSpan;
  vec2 ndc = uCenterNdc + offsetPx / (uResolution * 0.5);
  gl_Position = vec4(ndc, 0.0, 1.0);

  // Depth dimming on the far side of the tilted disc.
  float farFactor = clamp(-zCam * 0.55 + 0.5, 0.0, 1.0);
  float depthDim = mix(1.0, 0.36, uDepth * farFactor);

  float isSparkle = step(1.0 - uSparkle * 0.075, aSeed);
  float shimmer = 1.0 - uTwinkle * 0.45 * (0.5 + 0.5 * sin(uTime * (1.6 + aSeed * 3.8) + aSeed * 62.83));

  float radialT = smoothstep(uCoreSize * 0.85, 0.72, r);
  vec3 starTint = mix(uCoreColor, uArmColor, radialT);
  // Newly formed hot OB stars along spiral crests & ripples shift warmer/brighter white-blue.
  starTint = mix(starTint, vec3(0.95, 0.97, 1.0), clamp(onArm * 0.35 + rippleGlow * 0.45 + isSparkle * 0.4, 0.0, 0.85));
  if (r < uCoreSize * 1.4) {
    starTint = mix(starTint, vec3(1.0, 0.97, 0.92), clamp((1.0 - r / (uCoreSize * 1.4)) * 0.65, 0.0, 0.8));
  }

  float armBoost = mix(0.45, 1.55, onArm * uArmStrength + (1.0 - uArmStrength) * 0.55);
  float coreBoost = 1.0 + exp(-r / max(uCoreSize, 0.015)) * uCore * 0.85;
  float hoverBright = 1.0 + uPointerActive * uHoverBoost * 0.25 + wakeGlow * 0.55 + rippleGlow * 0.95;
  float dustDim = 1.0 - dustLane * 0.78;
  float edgeFade = smoothstep(1.08, 0.72, r);

  vColor = starTint;
  vAlpha = clamp(0.58 * armBoost * coreBoost * depthDim * shimmer * hoverBright * dustDim * edgeFade * uIntensity * (0.72 + aSeed * 0.5), 0.0, 1.0);
  vSparkle = isSparkle;

  float sizeMul = mix(0.72, 1.38, aSeed) * (1.0 + isSparkle * 1.15) * (1.0 + uGlow * 0.15);
  gl_PointSize = clamp(uStarSize * uDpr * persp * sizeMul, 1.0, 14.0);
}
`

const STAR_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec3 vColor;
in float vAlpha;
in float vSparkle;
out vec4 fragColor;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  if (d > 1.0) discard;

  float soft = exp(-d * d * 3.4);
  if (vSparkle > 0.5) {
    float crossFlare = exp(-abs(c.x) * 14.0) * exp(-abs(c.y) * 3.5) + exp(-abs(c.y) * 14.0) * exp(-abs(c.x) * 3.5);
    soft = max(soft, crossFlare * 0.45);
  }

  fragColor = vec4(vColor, vAlpha * soft);
}
`

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function linkProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc)
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc)
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs)
    if (fs) gl.deleteShader(fs)
    return null
  }
  const prog = gl.createProgram()
  if (!prog) {
    gl.deleteShader(vs)
    gl.deleteShader(fs)
    return null
  }
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog)
    return null
  }
  return prog
}

/**
 * Original SpaceLoom tilted spiral-galaxy backdrop rendered in WebGL2 (with Canvas2D fallback),
 * driven by `landingConfig.galaxyBackdrop`.
 */
export function BinaryOrbitsBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reducedMotion = useReducedMotion()
  const cfg = landingConfig.galaxyBackdrop

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !cfg.enabled) return

    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)

    const isCompact = width < 768
    const starCount = Math.max(
      2000,
      Math.round(cfg.stars * (isCompact ? cfg.mobileQuality : 1)),
    )

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    })

    if (!gl) {
      renderFallbackCanvas2D(canvas, cfg, starCount)
      return
    }

    const bgProg = linkProgram(gl, BG_VERTEX_SHADER, BG_FRAGMENT_SHADER)
    const starProg = linkProgram(gl, STAR_VERTEX_SHADER, STAR_FRAGMENT_SHADER)
    if (!bgProg || !starProg) {
      if (bgProg) gl.deleteProgram(bgProg)
      if (starProg) gl.deleteProgram(starProg)
      return
    }

    const bgVao = gl.createVertexArray()
    const starVao = gl.createVertexArray()
    const starBuffer = gl.createBuffer()
    if (!bgVao || !starVao || !starBuffer) {
      gl.deleteProgram(bgProg)
      gl.deleteProgram(starProg)
      if (bgVao) gl.deleteVertexArray(bgVao)
      if (starVao) gl.deleteVertexArray(starVao)
      if (starBuffer) gl.deleteBuffer(starBuffer)
      return
    }

    const vertices = buildGalaxyStarBuffer(starCount, cfg.innerVoid)
    gl.bindVertexArray(starVao)
    gl.bindBuffer(gl.ARRAY_BUFFER, starBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)

    const stride = STAR_FLOATS_PER_VERTEX * Float32Array.BYTES_PER_ELEMENT
    const bindAttr = (name: string, offsetFloats: number) => {
      const loc = gl.getAttribLocation(starProg, name)
      if (loc < 0) return
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, 1, gl.FLOAT, false, stride, offsetFloats * Float32Array.BYTES_PER_ELEMENT)
    }
    bindAttr('aRadius', 0)
    bindAttr('aAngle', 1)
    bindAttr('aScatter', 2)
    bindAttr('aHeight', 3)
    bindAttr('aSeed', 4)
    gl.bindVertexArray(null)

    const bgLoc = {
      uResolution: gl.getUniformLocation(bgProg, 'uResolution'),
      uCenterPx: gl.getUniformLocation(bgProg, 'uCenterPx'),
      uDiscSpan: gl.getUniformLocation(bgProg, 'uDiscSpan'),
      uCosTilt: gl.getUniformLocation(bgProg, 'uCosTilt'),
      uSinTilt: gl.getUniformLocation(bgProg, 'uSinTilt'),
      uCosRoll: gl.getUniformLocation(bgProg, 'uCosRoll'),
      uSinRoll: gl.getUniformLocation(bgProg, 'uSinRoll'),
      uArms: gl.getUniformLocation(bgProg, 'uArms'),
      uTwist: gl.getUniformLocation(bgProg, 'uTwist'),
      uArmStrength: gl.getUniformLocation(bgProg, 'uArmStrength'),
      uDust: gl.getUniformLocation(bgProg, 'uDust'),
      uCore: gl.getUniformLocation(bgProg, 'uCore'),
      uCoreSize: gl.getUniformLocation(bgProg, 'uCoreSize'),
      uInnerVoid: gl.getUniformLocation(bgProg, 'uInnerVoid'),
      uGlow: gl.getUniformLocation(bgProg, 'uGlow'),
      uIntensity: gl.getUniformLocation(bgProg, 'uIntensity'),
      uBgColor: gl.getUniformLocation(bgProg, 'uBgColor'),
      uArmColor: gl.getUniformLocation(bgProg, 'uArmColor'),
      uCoreColor: gl.getUniformLocation(bgProg, 'uCoreColor'),
      uRipples: gl.getUniformLocation(bgProg, 'uRipples'),
      uRippleStrength: gl.getUniformLocation(bgProg, 'uRippleStrength'),
    }

    const starLoc = {
      uResolution: gl.getUniformLocation(starProg, 'uResolution'),
      uCenterNdc: gl.getUniformLocation(starProg, 'uCenterNdc'),
      uDiscSpan: gl.getUniformLocation(starProg, 'uDiscSpan'),
      uDpr: gl.getUniformLocation(starProg, 'uDpr'),
      uTime: gl.getUniformLocation(starProg, 'uTime'),
      uSpeed: gl.getUniformLocation(starProg, 'uSpeed'),
      uArms: gl.getUniformLocation(starProg, 'uArms'),
      uTwist: gl.getUniformLocation(starProg, 'uTwist'),
      uArmStrength: gl.getUniformLocation(starProg, 'uArmStrength'),
      uDust: gl.getUniformLocation(starProg, 'uDust'),
      uCore: gl.getUniformLocation(starProg, 'uCore'),
      uCoreSize: gl.getUniformLocation(starProg, 'uCoreSize'),
      uThickness: gl.getUniformLocation(starProg, 'uThickness'),
      uCosTilt: gl.getUniformLocation(starProg, 'uCosTilt'),
      uSinTilt: gl.getUniformLocation(starProg, 'uSinTilt'),
      uCosRoll: gl.getUniformLocation(starProg, 'uCosRoll'),
      uSinRoll: gl.getUniformLocation(starProg, 'uSinRoll'),
      uStarSize: gl.getUniformLocation(starProg, 'uStarSize'),
      uSparkle: gl.getUniformLocation(starProg, 'uSparkle'),
      uTwinkle: gl.getUniformLocation(starProg, 'uTwinkle'),
      uDepth: gl.getUniformLocation(starProg, 'uDepth'),
      uGlow: gl.getUniformLocation(starProg, 'uGlow'),
      uIntensity: gl.getUniformLocation(starProg, 'uIntensity'),
      uArmColor: gl.getUniformLocation(starProg, 'uArmColor'),
      uCoreColor: gl.getUniformLocation(starProg, 'uCoreColor'),
      uPointer: gl.getUniformLocation(starProg, 'uPointer'),
      uPointerVel: gl.getUniformLocation(starProg, 'uPointerVel'),
      uPointerActive: gl.getUniformLocation(starProg, 'uPointerActive'),
      uWakeStrength: gl.getUniformLocation(starProg, 'uWakeStrength'),
      uHoverBoost: gl.getUniformLocation(starProg, 'uHoverBoost'),
      uRipples: gl.getUniformLocation(starProg, 'uRipples'),
      uRippleStrength: gl.getUniformLocation(starProg, 'uRippleStrength'),
    }

    const bgRgb = hexToRgbNorm(cfg.backgroundColor)
    const armRgb = hexToRgbNorm(cfg.colors[0])
    const coreRgb = hexToRgbNorm(cfg.colors[1])
    let ptrX = 0
    let ptrY = 0
    let ptrVelX = 0
    let ptrVelY = 0
    let ptrTargetActive = 0
    let ptrActive = 0
    let smoothScroll = 0

    const activePose = () => {
      const mobile = width < 768
      const baseX = mobile ? 0.52 : cfg.centerX
      const baseY = mobile ? 0.25 : cfg.centerY
      const p = smoothScroll
      // Smoothly glide the galaxy across the background as the user scrolls through the 4 chapters.
      const centerX = baseX + (mobile ? 0 : Math.sin(p * Math.PI) * -0.18 - p * 0.14)
      const centerY = baseY + p * 0.12
      const tiltDeg = Math.min(82, cfg.tiltDeg + p * 11)
      const rollDeg = cfg.rollDeg + p * 16
      const scale = cfg.scale * (mobile ? 0.85 : 1) * (1 + Math.sin(p * Math.PI) * 0.16)
      const intensity = cfg.intensity * (mobile ? 0.72 : 1) * (1 - p * 0.28)
      return { centerX, centerY, tiltDeg, rollDeg, scale, intensity }
    }

    const rippleData = new Float32Array(MAX_RIPPLES * 3)
    const rippleTimes = new Float32Array(MAX_RIPPLES).fill(-10)
    let rippleCursor = 0

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      gl.viewport(0, 0, canvas.width, canvas.height)
    }

    let elapsedSec = 0
    let lastNowMs = performance.now()
    let raf = 0

    const draw = (nowMs: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (nowMs - lastNowMs) / 1000))
      lastNowMs = nowMs
      if (!reducedMotion && !document.hidden) {
        elapsedSec += rawDt
      }

      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      const targetScroll = Math.max(0, Math.min(1, window.scrollY / maxScroll))
      smoothScroll += (targetScroll - smoothScroll) * Math.min(1, rawDt * 8)

      ptrActive += (ptrTargetActive - ptrActive) * Math.min(1, rawDt * 6)
      ptrVelX *= Math.exp(-rawDt * 5)
      ptrVelY *= Math.exp(-rawDt * 5)

      for (let i = 0; i < MAX_RIPPLES; i++) {
        const start = rippleTimes[i] ?? -10
        const age = start >= 0 ? elapsedSec - start : -1
        rippleData[i * 3 + 2] = age >= 0 && age < RIPPLE_LIFETIME_SEC ? age : -1
      }

      const pose = activePose()
      const tiltRad = (pose.tiltDeg * Math.PI) / 180
      const rollRad = (pose.rollDeg * Math.PI) / 180
      const cosTilt = Math.cos(tiltRad)
      const sinTilt = Math.sin(tiltRad)
      const cosRoll = Math.cos(rollRad)
      const sinRoll = Math.sin(rollRad)
      const discSpan = galaxyDiscSpanPx(width, height, pose.scale)
      const centerPxX = pose.centerX * width
      const centerPxY = pose.centerY * height
      const centerNdcX = pose.centerX * 2 - 1
      const centerNdcY = 1 - pose.centerY * 2

      gl.disable(gl.BLEND)
      gl.useProgram(bgProg)
      gl.bindVertexArray(bgVao)
      gl.uniform2f(bgLoc.uResolution, width, height)
      gl.uniform2f(bgLoc.uCenterPx, centerPxX, centerPxY)
      gl.uniform1f(bgLoc.uDiscSpan, discSpan)
      gl.uniform1f(bgLoc.uCosTilt, cosTilt)
      gl.uniform1f(bgLoc.uSinTilt, sinTilt)
      gl.uniform1f(bgLoc.uCosRoll, cosRoll)
      gl.uniform1f(bgLoc.uSinRoll, sinRoll)
      gl.uniform1f(bgLoc.uArms, cfg.arms)
      gl.uniform1f(bgLoc.uTwist, cfg.twist)
      gl.uniform1f(bgLoc.uArmStrength, cfg.armStrength)
      gl.uniform1f(bgLoc.uDust, cfg.dust)
      gl.uniform1f(bgLoc.uCore, cfg.core)
      gl.uniform1f(bgLoc.uCoreSize, cfg.coreSize)
      gl.uniform1f(bgLoc.uInnerVoid, cfg.innerVoid)
      gl.uniform1f(bgLoc.uGlow, cfg.glow)
      gl.uniform1f(bgLoc.uIntensity, pose.intensity)
      gl.uniform3f(bgLoc.uBgColor, bgRgb[0], bgRgb[1], bgRgb[2])
      gl.uniform3f(bgLoc.uArmColor, armRgb[0], armRgb[1], armRgb[2])
      gl.uniform3f(bgLoc.uCoreColor, coreRgb[0], coreRgb[1], coreRgb[2])
      gl.uniform3fv(bgLoc.uRipples, rippleData)
      gl.uniform1f(bgLoc.uRippleStrength, cfg.clickRipple ? cfg.rippleStrength : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)

      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
      gl.useProgram(starProg)
      gl.bindVertexArray(starVao)
      gl.uniform2f(starLoc.uResolution, width, height)
      gl.uniform2f(starLoc.uCenterNdc, centerNdcX, centerNdcY)
      gl.uniform1f(starLoc.uDiscSpan, discSpan)
      gl.uniform1f(starLoc.uDpr, dpr)
      gl.uniform1f(starLoc.uTime, elapsedSec)
      gl.uniform1f(starLoc.uSpeed, cfg.speed)
      gl.uniform1f(starLoc.uArms, cfg.arms)
      gl.uniform1f(starLoc.uTwist, cfg.twist)
      gl.uniform1f(starLoc.uArmStrength, cfg.armStrength)
      gl.uniform1f(starLoc.uDust, cfg.dust)
      gl.uniform1f(starLoc.uCore, cfg.core)
      gl.uniform1f(starLoc.uCoreSize, cfg.coreSize)
      gl.uniform1f(starLoc.uThickness, cfg.thickness)
      gl.uniform1f(starLoc.uCosTilt, cosTilt)
      gl.uniform1f(starLoc.uSinTilt, sinTilt)
      gl.uniform1f(starLoc.uCosRoll, cosRoll)
      gl.uniform1f(starLoc.uSinRoll, sinRoll)
      gl.uniform1f(starLoc.uStarSize, cfg.starSize)
      gl.uniform1f(starLoc.uSparkle, cfg.sparkle)
      gl.uniform1f(starLoc.uTwinkle, cfg.twinkle)
      gl.uniform1f(starLoc.uDepth, cfg.depth)
      gl.uniform1f(starLoc.uGlow, cfg.glow)
      gl.uniform1f(starLoc.uIntensity, pose.intensity)
      gl.uniform3f(starLoc.uArmColor, armRgb[0], armRgb[1], armRgb[2])
      gl.uniform3f(starLoc.uCoreColor, coreRgb[0], coreRgb[1], coreRgb[2])
      gl.uniform2f(starLoc.uPointer, ptrX, ptrY)
      gl.uniform2f(starLoc.uPointerVel, ptrVelX, ptrVelY)
      gl.uniform1f(starLoc.uPointerActive, ptrActive)
      gl.uniform1f(starLoc.uWakeStrength, cfg.hoverWake ? cfg.wakeStrength : 0)
      gl.uniform1f(starLoc.uHoverBoost, cfg.hoverBoost)
      gl.uniform3fv(starLoc.uRipples, rippleData)
      gl.uniform1f(starLoc.uRippleStrength, cfg.clickRipple ? cfg.rippleStrength : 0)
      gl.drawArrays(gl.POINTS, 0, starCount)
      gl.bindVertexArray(null)
    }

    const onResize = () => {
      resize()
      draw(performance.now())
    }

    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotion || !cfg.interactive) return
      const hit = screenToGalaxyDisc(e.clientX, e.clientY, width, height, activePose())
      if (!hit) {
        ptrTargetActive = 0
        return
      }
      ptrVelX = Math.max(-1.5, Math.min(1.5, (hit.x - ptrX) * 8))
      ptrVelY = Math.max(-1.5, Math.min(1.5, (hit.y - ptrY) * 8))
      ptrX = hit.x
      ptrY = hit.y
      ptrTargetActive = 1
    }

    const onPointerLeave = () => {
      ptrTargetActive = 0
    }

    const onPointerDown = (e: PointerEvent) => {
      if (reducedMotion || !cfg.interactive || !cfg.clickRipple) return
      const target = e.target instanceof Element ? e.target : null
      if (target?.closest('button, a, input, select, textarea, [role="button"], [role="radio"]')) return
      const hit = screenToGalaxyDisc(e.clientX, e.clientY, width, height, activePose())
      if (!hit) return
      rippleData[rippleCursor * 3] = hit.x
      rippleData[rippleCursor * 3 + 1] = hit.y
      rippleTimes[rippleCursor] = elapsedSec
      rippleCursor = (rippleCursor + 1) % MAX_RIPPLES
    }

    resize()
    draw(performance.now())

    window.addEventListener('resize', onResize)
    if (!reducedMotion && cfg.interactive) {
      window.addEventListener('pointermove', onPointerMove, { passive: true })
      window.addEventListener('pointerleave', onPointerLeave)
      window.addEventListener('pointerdown', onPointerDown, { passive: true })
    }

    if (!reducedMotion) {
      const tick = (nowMs: number) => {
        draw(nowMs)
        raf = window.requestAnimationFrame(tick)
      }
      raf = window.requestAnimationFrame(tick)
    }

    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('pointerdown', onPointerDown)
      if (raf) window.cancelAnimationFrame(raf)
      gl.deleteBuffer(starBuffer)
      gl.deleteVertexArray(starVao)
      gl.deleteVertexArray(bgVao)
      gl.deleteProgram(starProg)
      gl.deleteProgram(bgProg)
    }
  }, [cfg, reducedMotion])

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-void">
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </div>
  )
}

/** Graceful static Canvas2D spiral fallback when WebGL2 is unavailable. */
function renderFallbackCanvas2D(
  canvas: HTMLCanvasElement,
  cfg: typeof landingConfig.galaxyBackdrop,
  starCount: number,
) {
  const width = window.innerWidth
  const height = window.innerHeight
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.max(1, Math.floor(width * dpr))
  canvas.height = Math.max(1, Math.floor(height * dpr))
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = cfg.backgroundColor
  ctx.fillRect(0, 0, width, height)

  const span = galaxyDiscSpanPx(width, height, cfg.scale)
  const cx = cfg.centerX * width
  const cy = cfg.centerY * height
  const cosT = Math.cos((cfg.tiltDeg * Math.PI) / 180)
  const roll = (cfg.rollDeg * Math.PI) / 180
  const cosR = Math.cos(roll)
  const sinR = Math.sin(roll)

  const count = Math.min(starCount, 4000)
  const buf = buildGalaxyStarBuffer(count, cfg.innerVoid)
  for (let i = 0; i < count; i++) {
    const base = i * STAR_FLOATS_PER_VERTEX
    const r = buf[base] ?? 0
    const angle = buf[base + 1] ?? 0
    const scatter = buf[base + 2] ?? 0
    const theta = angle + scatter * 0.4
    const x1 = r * Math.cos(theta)
    const y1 = r * Math.sin(theta) * cosT
    const x2 = x1 * cosR - y1 * sinR
    const y2 = x1 * sinR + y1 * cosR
    ctx.fillStyle = r < cfg.coreSize * 2 ? cfg.colors[1] : cfg.colors[0]
    ctx.globalAlpha = Math.max(0.1, (1 - r * 0.7) * 0.7)
    ctx.fillRect(cx + x2 * span, cy - y2 * span, cfg.starSize, cfg.starSize)
  }
  ctx.globalAlpha = 1
}
