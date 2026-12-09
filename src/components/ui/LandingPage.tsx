import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, Glass } from 'glisse'
import { HugeiconsIcon } from '@hugeicons/react'
import { GithubIcon } from '@hugeicons/core-free-icons'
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

          <Glass id="walkthrough" variant="regular" className="overflow-hidden rounded-panel border border-hairline lg:col-span-7">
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
