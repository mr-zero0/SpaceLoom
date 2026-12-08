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
    label: NonEmpty,
    caption: NonEmpty,
  }),
  stepsHeading: NonEmpty,
  stepCarouselIntervalMs: z.number().int().min(0),
  steps: z
    .array(
      z.object({
        index: NonEmpty,
        title: NonEmpty,
        detail: NonEmpty,
      }),
    )
    .min(1),
  featuredHeading: NonEmpty,
  featuredMomentIds: z.array(NonEmpty).min(1),
  momentThumbnails: z.record(NonEmpty, LocalAsset),
  depthCarousel: z.object({
    cardWidth: z.number().positive(),
    cardHeight: z.number().positive(),
    radius: z.number().nonnegative(),
    tint: HexColor,
    depth: z.number().positive(),
    spread: z.number(),
    tilt: z.number(),
    tiltDirection: z.enum(['left', 'right']),
    perspective: z.number().positive(),
    visibleCards: z.number().int().positive(),
    falloff: z.number().min(0).max(1),
    blur: z.number().nonnegative(),
    duration: z.number().nonnegative(),
    ease: NonEmpty,
  }),
  dataCredits: z.array(NonEmpty).min(1),
})
