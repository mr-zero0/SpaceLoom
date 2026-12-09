import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, Glass } from 'glisse'
import { HugeiconsIcon } from '@hugeicons/react'
import { GithubIcon, LaptopIcon, SmartPhone01Icon } from '@hugeicons/core-free-icons'
import { aiConfig, audienceUiConfig, getAudienceProfile, landingConfig, momentsConfig } from '../../config'
import { useCompact } from '../../hooks/useMediaQuery'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { useSpaceStore } from '../../store/useSpaceStore'
import { BrandLogo } from './BrandLogo'
import { FeaturedViewsCarousel } from './FeaturedViewsCarousel'
import { HowItWorksStack } from './HowItWorksStack'
import { ObservatoryBackdrop } from './ObservatoryBackdrop'

type LandingPageProps = {
  onLaunch: () => void
  onOpenView: (viewHash: string) => void
}

/** Minimalistic observatory overview shown at `/` before launching the 3D WebGL scene. */
export function LandingPage({ onLaunch, onOpenView }: LandingPageProps) {
  const ageTierId = useSpaceStore((s) => s.ageTierId)
  const setAgeTier = useSpaceStore((s) => s.setAgeTier)
  const activeProfile = getAudienceProfile(ageTierId)
  const compact = useCompact()
  const reducedMotion = useReducedMotion()
  const videoRef = useRef<HTMLVideoElement>(null)
  const manualPausedRef = useRef(false)
  const hoverPausedRef = useRef(false)
  const manualDeviceRef = useRef(false)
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

  const featuredMoments = landingConfig.featuredMomentIds
    .map((id) => momentsConfig.moments.find((m) => m.id === id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m))

  return (
    <div className="relative min-h-full bg-void text-ink flex flex-col">
      <ObservatoryBackdrop />
      <header className="sticky top-0 z-20">
        <Glass variant="regular" className="border-b border-hairline px-3 py-2.5 sm:px-8 sm:py-3">
          <div className="mx-auto flex max-w-6xl items-center gap-3 sm:gap-4">
            <BrandLogo labelAsSpan />
            <span className="hidden font-mono text-micro uppercase text-ink-faint sm:inline">{landingConfig.tagline}</span>
            <Button
              variant="filled"
              tint="#2f66c4"
              size="sm"
              onClick={onLaunch}
              className="ml-auto shrink-0 font-mono text-[10px] uppercase sm:ml-0 sm:text-micro"
            >
              {landingConfig.primaryCtaLabel}
            </Button>
          </div>
        </Glass>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 space-y-8 px-3 py-6 sm:space-y-12 sm:px-8 sm:py-12">
        <section className="grid gap-6 sm:gap-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 sm:space-y-5 lg:col-span-5">
            <p className="font-mono text-micro uppercase text-signal">{landingConfig.kicker}</p>
            <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-4xl">{landingConfig.tagline}</h1>
            <p className="text-sm leading-relaxed text-ink-muted sm:text-base">{landingConfig.subtitle}</p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button variant="filled" tint="#2f66c4" size="lg" onClick={onLaunch} className="font-medium">
                {landingConfig.primaryCtaLabel} →
              </Button>
              <Button
                variant="glass"
                size="lg"
                onClick={() => {
                  const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
                  document.getElementById('walkthrough')?.scrollIntoView({ behavior })
                }}
              >
                {landingConfig.secondaryCtaLabel}
              </Button>
            </div>
            <Glass variant="regular" className="rounded-panel border border-hairline p-3.5">
              <p className="font-mono text-micro uppercase text-ink-faint">{audienceUiConfig.landingHeading}</p>
              <div role="radiogroup" aria-label="Audience level" className="mt-2 flex flex-wrap gap-1.5">
                {aiConfig.tiers.map((t) => (
                  <Button
                    key={t.id}
                    variant={ageTierId === t.id ? 'filled' : 'glass'}
                    size="sm"
                    role="radio"
                    aria-checked={ageTierId === t.id}
                    onClick={() => setAgeTier(t.id)}
                    className="font-mono text-[10px] uppercase sm:text-micro"
                    {...(ageTierId === t.id ? { tint: '#2f66c4' } : {})}
                  >
                    {t.label} · {t.ages}
                  </Button>
                ))}
              </div>
              <p className="mt-2 text-xs text-ink-muted">{activeProfile.summary}</p>
            </Glass>
          </div>

          <Glass id="walkthrough" variant="regular" className="overflow-hidden rounded-panel border border-hairline p-3.5 sm:p-4 lg:col-span-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-micro uppercase text-signal">{landingConfig.video.label}</span>
                <span className="rounded-full border border-hairline bg-white/5 px-2 py-0.5 font-mono text-[9px] uppercase text-ink-faint">
                  {videoPaused ? (hoveredPause ? 'Paused on hover' : 'Paused') : 'Live preview'}
                </span>
              </div>
              <div role="radiogroup" aria-label="Preview device" className="flex items-center gap-1 rounded-full border border-hairline bg-void/60 p-0.5">
                <button
                  type="button"
                  role="radio"
                  aria-checked={devicePreview === 'laptop'}
                  aria-label="Laptop view"
                  title="Laptop view"
                  onClick={() => {
                    manualDeviceRef.current = true
                    setDevicePreview('laptop')
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] uppercase transition-colors ${
                    devicePreview === 'laptop' ? 'bg-signal/20 text-ink border border-signal/50' : 'text-ink-muted hover:text-ink border border-transparent'
                  }`}
                >
                  <HugeiconsIcon icon={LaptopIcon} size={14} strokeWidth={1.8} />
                  <span>Laptop</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={devicePreview === 'phone'}
                  aria-label="Phone view"
                  title="Phone view"
                  onClick={() => {
                    manualDeviceRef.current = true
                    setDevicePreview('phone')
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] uppercase transition-colors ${
                    devicePreview === 'phone' ? 'bg-signal/20 text-ink border border-signal/50' : 'text-ink-muted hover:text-ink border border-transparent'
                  }`}
                >
                  <HugeiconsIcon icon={SmartPhone01Icon} size={14} strokeWidth={1.8} />
                  <span>Phone</span>
                </button>
              </div>
            </div>

            <div
              className={
                devicePreview === 'laptop'
                  ? 'mx-auto w-full max-w-2xl px-1.5 sm:px-2'
                  : 'mx-auto w-56 sm:w-64'
              }
            >
              <div
                className={
                  devicePreview === 'laptop'
                    ? 'rounded-t-2xl border border-white/15 bg-[#0a0d13] p-2 shadow-2xl sm:p-2.5'
                    : 'rounded-[2.2rem] border-2 border-white/20 bg-[#0a0d13] p-2.5 shadow-2xl'
                }
              >
                {devicePreview === 'laptop' ? (
                  <div className="mb-1.5 flex items-center justify-center">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full border border-white/15 bg-white/15" />
                  </div>
                ) : (
                  <div className="mx-auto mb-2 flex h-3.5 w-20 items-center justify-end rounded-full border border-white/10 bg-black px-1.5">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-signal/40" />
                  </div>
                )}

                <button
                  type="button"
                  onClick={toggleVideo}
                  onMouseEnter={handleVideoEnter}
                  onMouseLeave={handleVideoLeave}
                  aria-label={videoPaused ? 'Play walkthrough video' : 'Pause walkthrough video'}
                  aria-pressed={!videoPaused}
                  className={`group relative block w-full cursor-pointer overflow-hidden border border-white/10 bg-void text-left focus-visible:outline-1 focus-visible:outline-signal ${
                    devicePreview === 'laptop' ? 'aspect-video rounded-[6px]' : 'aspect-[9/17] rounded-[1.5rem]'
                  }`}
                >
                  <video
                    ref={videoRef}
                    src={landingConfig.video.src}
                    poster={landingConfig.video.poster}
                    autoPlay={!reducedMotion}
                    muted
                    loop
                    playsInline
                    preload="auto"
                    onPlay={() => setVideoPaused(false)}
                    onPause={() => setVideoPaused(true)}
                    aria-label="SpaceLoom walkthrough video"
                    className="block h-full w-full bg-void object-cover"
                  />
                  {devicePreview === 'phone' && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-2 top-2 flex items-center justify-between rounded-full border border-hairline bg-void/60 px-2 py-1 backdrop-blur-md"
                    >
                      <span className="font-mono text-[8px] tracking-widest uppercase text-ink">SpaceLoom</span>
                      <span className="h-1.5 w-1.5 rounded-full bg-signal" />
                    </div>
                  )}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute rounded-panel border px-2.5 py-1 font-mono uppercase transition-opacity ${
                      devicePreview === 'laptop'
                        ? 'right-2.5 bottom-2.5 text-[10px]'
                        : 'inset-x-2.5 bottom-2.5 text-center text-[9px]'
                    } ${
                      videoPaused
                        ? 'liquid-glass-signal border-signal/65 text-ink opacity-100'
                        : 'liquid-glass-control border-hairline text-ink-muted opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    {hoveredPause
                      ? 'Paused on hover · Leave to play'
                      : videoPaused
                        ? 'Paused · Click to play'
                        : devicePreview === 'laptop'
                          ? 'Hover pauses · Click to toggle'
                          : 'Tap to pause'}
                  </span>
                </button>

                {devicePreview === 'phone' && (
                  <div aria-hidden="true" className="mx-auto mt-2 h-1 w-20 rounded-full bg-white/30" />
                )}
              </div>

              {devicePreview === 'laptop' && (
                <div
                  aria-hidden="true"
                  className="relative mx-auto -mt-px flex h-3.5 w-[104%] -translate-x-[2%] items-start justify-center rounded-b-xl border-x border-b border-white/15 bg-gradient-to-b from-[#252b38] to-[#0f131b] shadow-lg"
                >
                  <span className="h-1 w-14 rounded-b-md bg-black/55" />
                </div>
              )}
            </div>

            <p className="mt-3 border-t border-hairline pt-2.5 text-xs leading-relaxed text-ink-muted">{landingConfig.video.caption}</p>
          </Glass>
        </section>

        <HowItWorksStack
          heading={landingConfig.stepsHeading}
          steps={landingConfig.steps}
          carousel={landingConfig.howItWorksCarousel}
        />

        <FeaturedViewsCarousel
          heading={landingConfig.featuredHeading}
          moments={featuredMoments}
          onOpenView={onOpenView}
        />
      </main>

      <footer className="relative z-10">
        <Glass variant="regular" className="border-t border-hairline px-4 py-5 sm:px-8">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 font-mono text-micro text-ink-faint sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="shrink-0">SpaceLoom · {landingConfig.tagline}</span>
              <a
                href={landingConfig.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-ink-muted transition-colors hover:text-ink focus-visible:text-ink"
              >
                <HugeiconsIcon icon={GithubIcon} size={15} strokeWidth={1.8} />
                <span>{landingConfig.repoLabel}</span>
              </a>
            </div>
            <span>{landingConfig.dataCredits.join(' · ')}</span>
          </div>
        </Glass>
      </footer>
    </div>
  )
}
