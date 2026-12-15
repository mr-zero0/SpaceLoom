import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from 'glisse'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { getAudienceProfile, landingConfig, momentsConfig } from '../../config'
import { useCompact } from '../../hooks/useMediaQuery'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { useSpaceStore } from '../../store/useSpaceStore'
import { BinaryOrbitsBackdrop } from './BinaryOrbitsBackdrop'
import { BrandLogo } from './BrandLogo'
import { ScrollMomentsChapter } from './ScrollMomentsChapter'
import { ScrollTelemetryChapter, formatTelemetryStat } from './ScrollTelemetryChapter'
import { ScrollWalkthroughChapter } from './ScrollWalkthroughChapter'

gsap.registerPlugin(ScrollTrigger)

type LandingPageProps = {
  onLaunch: () => void
  onOpenView: (viewHash: string) => void
}

/**
 * Full-bleed scroll & motion-graphics observatory landing page (`/`),
 * backed by BinaryOrbitsBackdrop (WebGL2 spiral galaxy) and GSAP ScrollTrigger + Lenis.
 */
export function LandingPage({ onLaunch, onOpenView }: LandingPageProps) {
  const ageTierId = useSpaceStore((s) => s.ageTierId)
  const setAgeTier = useSpaceStore((s) => s.setAgeTier)
  const activeProfile = getAudienceProfile(ageTierId)
  const compact = useCompact()
  const reducedMotion = useReducedMotion()

  const rootRef = useRef<HTMLDivElement>(null)
  const progressBarRef = useRef<HTMLDivElement>(null)
  const lenisRef = useRef<Lenis | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const manualPausedRef = useRef(false)
  const hoverPausedRef = useRef(false)
  const manualDeviceRef = useRef(false)

  const [chapterLabel, setChapterLabel] = useState('01 // COSMOS')
  const [videoPaused, setVideoPaused] = useState(() => reducedMotion)
  const [hoveredPause, setHoveredPause] = useState(false)
  const [devicePreview, setDevicePreview] = useState<'laptop' | 'phone'>(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches ? 'phone' : 'laptop',
  )

  useEffect(() => {
    if (!manualDeviceRef.current) setDevicePreview(compact ? 'phone' : 'laptop')
  }, [compact])

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    if (reducedMotion) {
      v.pause()
      setVideoPaused(true)
      return
    }
    void v.play().catch(() => {
      setVideoPaused(true)
    })
  }, [reducedMotion])

  const handleVideoEnter = useCallback(() => {
    const v = videoRef.current
    if (!v || reducedMotion) return
    if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover)').matches) return
    hoverPausedRef.current = true
    setHoveredPause(true)
    v.pause()
  }, [reducedMotion])

  const handleVideoLeave = useCallback(() => {
    const v = videoRef.current
    hoverPausedRef.current = false
    setHoveredPause(false)
    if (!v || reducedMotion || manualPausedRef.current) return
    void v.play().catch(() => {
      setVideoPaused(true)
    })
  }, [reducedMotion])

  const toggleVideo = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) {
      manualPausedRef.current = false
      hoverPausedRef.current = false
      setHoveredPause(false)
      void v.play().then(() => setVideoPaused(false)).catch(() => setVideoPaused(true))
    } else {
      manualPausedRef.current = true
      v.pause()
      setVideoPaused(true)
    }
  }, [])

  const scrollToWalkthrough = useCallback(() => {
    const target = document.getElementById('walkthrough')
    if (!target) return
    if (lenisRef.current && !reducedMotion) {
      lenisRef.current.scrollTo(target, { duration: 1.15 })
    } else {
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' })
    }
  }, [reducedMotion])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    if (reducedMotion) {
      if (progressBarRef.current) progressBarRef.current.style.transform = 'scaleX(0)'
      return
    }

    const lenis = new Lenis({ lerp: 0.085, smoothWheel: true })
    lenisRef.current = lenis
    lenis.on('scroll', ScrollTrigger.update)

    const onTick = (timeSec: number) => {
      lenis.raf(timeSec * 1000)
    }
    gsap.ticker.add(onTick)
    gsap.ticker.lagSmoothing(0)

    const ctx = gsap.context(() => {
      // 1. Hero entrance choreography.
      gsap.from('.js-hero-line', {
        yPercent: 105,
        opacity: 0,
        duration: 0.95,
        stagger: 0.12,
        ease: 'power3.out',
        clearProps: 'transform',
      })
      gsap.fromTo(
        '.js-hero-orbit-arc',
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: 1.4, delay: 0.25, ease: 'power2.out' },
      )
      gsap.from('.js-hero-strip', {
        y: 22,
        opacity: 0,
        duration: 0.8,
        delay: 0.35,
        ease: 'power2.out',
        clearProps: 'transform',
      })

      // Fade out scroll cue once user starts scrolling.
      gsap.to('.js-scroll-cue', {
        opacity: 0,
        y: -10,
        scrollTrigger: {
          trigger: root,
          start: 'top top',
          end: '+=180',
          scrub: true,
        },
      })

      // Global top progress hairline.
      if (progressBarRef.current) {
        gsap.fromTo(
          progressBarRef.current,
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: root,
              start: 'top top',
              end: 'bottom bottom',
              scrub: true,
            },
          },
        )
      }

      // Active chapter indicator in header.
      const chapters = gsap.utils.toArray<HTMLElement>('[data-chapter]')
      for (const section of chapters) {
        const label = section.dataset.chapter
        if (!label) continue
        ScrollTrigger.create({
          trigger: section,
          start: 'top 48%',
          end: 'bottom 48%',
          onEnter: () => setChapterLabel(label),
          onEnterBack: () => setChapterLabel(label),
        })
      }

      // 2. Chapter 2: Word-by-word scroll-scrubbed statement & odometer counters.
      const scrubWords = gsap.utils.toArray<HTMLElement>('.js-scrub-word')
      const scrubContainer = scrubWords[0]?.parentElement ?? null
      if (scrubWords.length > 0 && scrubContainer) {
        gsap.fromTo(
          scrubWords,
          { opacity: 0.18 },
          {
            opacity: 1,
            stagger: 0.04,
            ease: 'none',
            scrollTrigger: {
              trigger: scrubContainer,
              start: 'top 82%',
              end: 'bottom 48%',
              scrub: 0.55,
            },
          },
        )
      }

      const odometers = gsap.utils.toArray<HTMLElement>('.js-odometer')
      for (const el of odometers) {
        const target = Number(el.dataset.target ?? 0)
        const suffix = el.dataset.suffix ?? ''
        const counter = { value: 0 }
        gsap.to(counter, {
          value: target,
          duration: 1.35,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
          onUpdate: () => {
            el.textContent = formatTelemetryStat(counter.value, suffix)
          },
        })
      }

      for (const block of gsap.utils.toArray<HTMLElement>('.js-reveal-block')) {
        gsap.from(block, {
          y: 28,
          opacity: 0,
          duration: 0.75,
          ease: 'power2.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: block,
            start: 'top 86%',
            once: true,
          },
        })
      }

      // 3. Chapter 3: Walkthrough device scale/tilt scrub & SVG orbital spine draw.
      const stage = root.querySelector<HTMLElement>('.js-walkthrough-stage')
      if (stage) {
        gsap.fromTo(
          stage,
          { scale: 0.9, rotateX: 8, y: 36, opacity: 0.55 },
          {
            scale: 1,
            rotateX: 0,
            y: 0,
            opacity: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: stage,
              start: 'top 88%',
              end: 'center 52%',
              scrub: 0.65,
            },
          },
        )
      }

      const orbitDraw = root.querySelector<SVGLineElement>('.js-orbit-draw')
      if (orbitDraw) {
        gsap.fromTo(
          orbitDraw,
          { strokeDashoffset: 1 },
          {
            strokeDashoffset: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: orbitDraw,
              start: 'top 78%',
              end: 'bottom 42%',
              scrub: 0.5,
            },
          },
        )
      }

      // 4. Chapter 4: Desktop pinned horizontal scroll moment track.
      const mm = gsap.matchMedia()
      mm.add('(min-width: 1024px)', () => {
        const pinSection = root.querySelector<HTMLElement>('.js-moments-pin')
        const track = root.querySelector<HTMLElement>('.js-moments-track')
        if (!pinSection || !track) return

        const travel = () => Math.max(0, track.scrollWidth - window.innerWidth + 64)
        if (travel() <= 0) return

        gsap.to(track, {
          x: () => -travel(),
          ease: 'none',
          scrollTrigger: {
            trigger: pinSection,
            pin: true,
            scrub: 0.85,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            end: () => `+=${Math.max(900, travel())}`,
          },
        })
      })

      const closing = root.querySelector<HTMLElement>('.js-closing-block')
      if (closing) {
        gsap.from(closing, {
          y: 42,
          opacity: 0,
          duration: 0.9,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: closing,
            start: 'top 86%',
            once: true,
          },
        })
      }
    }, root)

    const refreshId = window.setTimeout(() => ScrollTrigger.refresh(), 120)

    return () => {
      window.clearTimeout(refreshId)
      ctx.revert()
      gsap.ticker.remove(onTick)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [reducedMotion])

  const featuredMoments = landingConfig.featuredMomentIds
    .map((id) => momentsConfig.moments.find((m) => m.id === id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m))

  const { heroDisplay, heroAccent, scrollCue, telemetryStats } = landingConfig.scrollExperience

  return (
    <div ref={rootRef} className="relative min-h-full overflow-x-clip bg-void text-ink flex flex-col">
      <BinaryOrbitsBackdrop />

      {/* Minimal fixed observatory header with live chapter readout + scroll progress hairline */}
      <header className="sticky top-0 z-30 w-full border-b border-hairline bg-void/75 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-8 sm:py-3">
          <div className="min-w-0 shrink">
            <BrandLogo labelAsSpan />
          </div>
          <span className="hidden font-mono text-micro uppercase text-ink-faint md:inline">
            {chapterLabel}
          </span>
          <Button
            variant="filled"
            tint="#2f66c4"
            size="sm"
            onClick={onLaunch}
            className="ml-auto shrink-0 font-mono text-[10px] uppercase sm:text-micro"
          >
            {landingConfig.primaryCtaLabel}
          </Button>
        </div>
        <div
          ref={progressBarRef}
          aria-hidden="true"
          className="h-[1px] w-full origin-left scale-x-0 bg-signal"
        />
      </header>

      <main className="relative z-10 w-full min-w-0 flex-1">
        {/* Chapter 1: Full-viewport editorial hero with unobstructed Binary Orbits spiral galaxy */}
        <section
          data-chapter="01 // COSMOS"
          aria-label="SpaceLoom overview"
          className="relative mx-auto flex min-h-[calc(100svh-52px)] w-full max-w-6xl flex-col justify-between px-4 pt-10 pb-8 sm:px-8 sm:pt-16 sm:pb-10"
        >
          <div className="my-auto w-full max-w-2xl space-y-6 sm:space-y-8">
            <div className="flex items-start gap-2.5 font-mono text-[10px] uppercase leading-relaxed text-signal sm:items-center sm:text-micro">
              <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-signal sm:mt-0" />
              <span>{landingConfig.kicker}</span>
            </div>

            <div className="relative space-y-2">
              <div className="overflow-hidden">
                <h1 className="js-hero-line text-[clamp(2.65rem,9vw,7.5rem)] font-semibold leading-[0.88] tracking-[-0.045em] text-ink [text-shadow:0_4px_24px_rgba(6,8,13,0.9)]">
                  {heroDisplay[0]}
                </h1>
              </div>
              <div className="overflow-hidden">
                <div className="js-hero-line flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className="text-[clamp(2.65rem,9vw,7.5rem)] font-semibold leading-[0.88] tracking-[-0.045em] text-ink [text-shadow:0_4px_24px_rgba(6,8,13,0.9)]">
                    {heroDisplay[1]}
                  </span>
                  <span className="font-mono text-xs uppercase tracking-[0.2em] text-signal sm:text-sm">
                    {heroAccent}
                  </span>
                </div>
              </div>

              {/* Animated SVG orbital trajectory underline */}
              <svg
                aria-hidden="true"
                viewBox="0 0 420 26"
                fill="none"
                className="mt-2 h-5 w-full max-w-md overflow-visible"
              >
                <path
                  d="M2 18 C 115 2, 270 2, 414 14"
                  stroke="#9cc3ff"
                  strokeOpacity="0.65"
                  strokeWidth="1.25"
                  pathLength={1}
                  strokeDasharray="1"
                  className="js-hero-orbit-arc"
                />
                <circle cx="414" cy="14" r="2.5" fill="#9cc3ff" />
              </svg>
            </div>

            <p className="js-hero-strip max-w-lg text-sm leading-relaxed text-ink-muted sm:text-base [text-shadow:0_2px_14px_rgba(6,8,13,0.95)]">
              {landingConfig.subtitle}
            </p>

            <div className="js-hero-strip flex flex-wrap items-center gap-3 pt-1">
              <Button variant="filled" tint="#2f66c4" size="lg" onClick={onLaunch} className="font-medium">
                {landingConfig.primaryCtaLabel} →
              </Button>
              <Button variant="glass" size="lg" onClick={scrollToWalkthrough}>
                {landingConfig.secondaryCtaLabel}
              </Button>
            </div>
          </div>

          {/* Bottom hairline telemetry strip + scroll prompt */}
          <div className="js-hero-strip mt-10 flex flex-col gap-4 border-t border-hairline pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint sm:text-micro">
              {telemetryStats.slice(0, 3).map((s) => (
                <span key={s.label} className="inline-flex items-center gap-2">
                  <span className="text-ink tabular-nums">{formatTelemetryStat(s.value, s.suffix)}</span>
                  <span>{s.label}</span>
                </span>
              ))}
            </div>

            <div className="js-scroll-cue inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-signal sm:text-micro">
              <span>{scrollCue}</span>
              <span aria-hidden="true">↓</span>
            </div>
          </div>
        </section>

        <ScrollTelemetryChapter
          ageTierId={ageTierId}
          activeProfile={activeProfile}
          onSelectTier={setAgeTier}
        />

        <ScrollWalkthroughChapter
          devicePreview={devicePreview}
          videoPaused={videoPaused}
          hoveredPause={hoveredPause}
          reducedMotion={reducedMotion}
          videoRef={videoRef}
          onSelectDevice={(dev) => {
            manualDeviceRef.current = true
            setDevicePreview(dev)
          }}
          onToggleVideo={toggleVideo}
          onVideoEnter={handleVideoEnter}
          onVideoLeave={handleVideoLeave}
          onPlayStateChange={(playing) => setVideoPaused(!playing)}
        />

        <ScrollMomentsChapter
          moments={featuredMoments}
          onOpenView={onOpenView}
          onLaunch={onLaunch}
        />
      </main>
    </div>
  )
}
