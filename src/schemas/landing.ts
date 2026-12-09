import { z } from 'zod'

const NonEmpty = z.string().min(1)
const LocalAsset = z.string().startsWith('/')
const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/)

const ConstellationStarSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  mag: z.number().positive(),
  color: HexColor,
  label: NonEmpty.optional(),
})

const ConstellationSchema = z
  .object({
    id: NonEmpty,
    stars: z.array(ConstellationStarSchema).min(2),
    edges: z.array(z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative()])).min(1),
  })
  .refine(
    (c) => c.edges.every(([a, b]) => a < c.stars.length && b < c.stars.length && a !== b),
    'Constellation edge index out of range',
  )

/** Schema for the minimalistic landing page configuration. */
export const LandingConfigSchema = z.object({
  version: z.literal(1),
  kicker: NonEmpty,
  tagline: NonEmpty,
  subtitle: NonEmpty,
  primaryCtaLabel: NonEmpty,
  secondaryCtaLabel: NonEmpty,
  backdrop: z.object({
    starCount: z.number().int().positive(),
    milkyWayStarCount: z.number().int().nonnegative(),
    driftDegPerSec: z.number().nonnegative(),
    parallaxPx: z.number().nonnegative(),
    zenithGlowHex: HexColor,
    limbHex: HexColor,
    limbCoreHex: HexColor,
    reticleHex: HexColor,
    spectralColors: z.array(HexColor).min(1),
    constellations: z.array(ConstellationSchema),
  }),
  video: z.object({
    src: LocalAsset,
    poster: LocalAsset,
    phoneSrc: LocalAsset,
    phonePoster: LocalAsset,
    label: NonEmpty,
    caption: NonEmpty,
  }),
  stepsHeading: NonEmpty,
  steps: z
    .array(
      z.object({
        index: NonEmpty,
        icon: z.enum(['orbit', 'telescope', 'ai-chat']),
        title: NonEmpty,
        detail: NonEmpty,
        image: LocalAsset,
        imageAlt: NonEmpty,
      }),
    )
    .min(1),
  howItWorksCarousel: z.object({
    baseWidth: z.number().positive(),
    aspectRatio: z.number().positive(),
    effect: z.enum(['tilt', 'slide', 'scale', 'fade', 'cube']),
    indicator: z.enum(['dots', 'bars', 'counter', 'none']),
    arrows: z.boolean(),
    loop: z.boolean(),
    autoplay: z.boolean(),
    autoplayDelay: z.number().int().positive(),
    pauseOnHover: z.boolean(),
    gap: z.number().nonnegative(),
    radius: z.number().nonnegative(),
    frame: z.boolean(),
  }),
  featuredHeading: NonEmpty,
  featuredMomentIds: z.array(NonEmpty).min(1),
  momentThumbnails: z.record(NonEmpty, LocalAsset),
  flexCarousel: z.object({
    preset: z.enum(['liquid', 'ribbon', 'vortex', 'arch']),
    intro: z.enum(['rise', 'bloom', 'spin', 'deal', 'none']),
    fit: z.enum(['natural', 'portrait', 'square', 'landscape']),
    cardHeight: z.number().positive().max(1),
    gap: z.number().nonnegative(),
    radius: z.number().nonnegative(),
    squeeze: z.number().min(0).max(1),
    focusOnClick: z.boolean(),
    captions: z.boolean(),
    captureWheel: z.boolean(),
  }),
  dataCredits: z.array(NonEmpty).min(1),
  repoUrl: z.url(),
  repoLabel: NonEmpty,
})
