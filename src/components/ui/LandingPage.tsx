import { useCallback, useEffect, useRef, useState } from 'react'
import { aiConfig, audienceUiConfig, getAudienceProfile, landingConfig, momentsConfig } from '../../config'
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
  const reducedMotion = useReducedMotion()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [videoPaused, setVideoPaused] = useState(() => reducedMotion)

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

  const toggleVideo = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) {
      void v.play().then(() => setVideoPaused(false)).catch(() => setVideoPaused(true))
    } else {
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
      <header className="sticky top-0 z-20 border-b border-hairline liquid-glass-bar px-3 py-2.5 sm:px-8 sm:py-3">
        <div className="mx-auto flex max-w-6xl items-center gap-3 sm:gap-4">
          <BrandLogo labelAsSpan />
          <span className="hidden font-mono text-micro uppercase text-ink-faint sm:inline">{landingConfig.tagline}</span>
          <button
            type="button"
            onClick={onLaunch}
            className="liquid-glass-signal ml-auto shrink-0 cursor-pointer rounded-panel border border-signal/55 px-3 py-1.5 font-mono text-[10px] uppercase text-ink transition-all hover:border-signal focus-visible:outline-1 focus-visible:outline-signal sm:ml-0 sm:px-3.5 sm:text-micro"
          >
            {landingConfig.primaryCtaLabel}
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 space-y-8 px-3 py-6 sm:space-y-12 sm:px-8 sm:py-12">
        <section className="grid gap-6 sm:gap-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 sm:space-y-5 lg:col-span-5">
            <p className="font-mono text-micro uppercase text-signal">{landingConfig.kicker}</p>
            <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-4xl">{landingConfig.tagline}</h1>
            <p className="text-sm leading-relaxed text-ink-muted sm:text-base">{landingConfig.subtitle}</p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onLaunch}
                className="liquid-glass-signal cursor-pointer rounded-panel border border-signal/65 px-4 py-2.5 text-sm font-medium text-ink transition-all hover:border-signal focus-visible:outline-1 focus-visible:outline-signal"
              >
                {landingConfig.primaryCtaLabel} →
              </button>
              <a
                href="#walkthrough"
                onClick={(e) => {
                  e.preventDefault()
                  const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
                  document.getElementById('walkthrough')?.scrollIntoView({ behavior })
                }}
                className="hud-button text-sm transition-colors hover:border-hairline-strong"
              >
                {landingConfig.secondaryCtaLabel}
              </a>
            </div>
            <div className="liquid-glass liquid-glass-sheen rounded-panel border border-hairline p-3.5">
              <p className="font-mono text-micro uppercase text-ink-faint">{audienceUiConfig.landingHeading}</p>
              <div role="radiogroup" aria-label="Audience level" className="mt-2 flex flex-wrap gap-1.5">
                {aiConfig.tiers.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={ageTierId === t.id}
                    onClick={() => setAgeTier(t.id)}
                    className={`cursor-pointer rounded-panel border px-2.5 py-1 font-mono text-micro uppercase transition-all ${
                      ageTierId === t.id
                        ? 'liquid-glass-signal border-signal text-ink'
                        : 'liquid-glass-control border-hairline text-ink-muted hover:border-hairline-strong hover:text-ink'
                    }`}
                  >
                    {t.label} · {t.ages}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-ink-muted">{activeProfile.summary}</p>
            </div>
          </div>

          <div id="walkthrough" className="liquid-glass-elevated liquid-glass-sheen overflow-hidden rounded-panel border border-hairline lg:col-span-7">
            <button
              type="button"
              onClick={toggleVideo}
              aria-label={videoPaused ? 'Play walkthrough video' : 'Pause walkthrough video'}
              aria-pressed={!videoPaused}
              className="group relative block w-full cursor-pointer bg-void text-left focus-visible:outline-1 focus-visible:outline-signal"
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
                className="block aspect-video w-full bg-void object-cover"
              />
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute right-3 bottom-3 rounded-panel border px-2.5 py-1 font-mono text-[10px] uppercase transition-opacity ${
                  videoPaused
                    ? 'liquid-glass-signal border-signal/65 text-ink opacity-100'
                    : 'liquid-glass-control border-hairline text-ink-muted opacity-0 group-hover:opacity-100'
                }`}
              >
                {videoPaused ? 'Paused · Click to play' : 'Click to pause'}
              </span>
            </button>
            <div className="flex flex-col gap-1 border-t border-hairline px-3.5 py-2.5">
              <span className="font-mono text-micro uppercase text-signal">{landingConfig.video.label}</span>
              <span className="text-xs leading-relaxed text-ink-muted">{landingConfig.video.caption}</span>
            </div>
          </div>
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

      <footer className="relative z-10 border-t border-hairline liquid-glass-bar px-4 py-5 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 font-mono text-micro text-ink-faint sm:flex-row sm:items-center sm:justify-between">
          <span className="shrink-0">SpaceLoom · {landingConfig.tagline}</span>
          <span>{landingConfig.dataCredits.join(' · ')}</span>
        </div>
      </footer>
    </div>
  )
}
