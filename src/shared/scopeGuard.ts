import type { ScopeGuardConfig } from '../schemas/ai'

export type ScopeBlockReason = 'explicit' | 'injection' | 'profanity' | 'off_topic'

export type ScopeEvaluation =
  | { allowed: true; maskedQuestion: string; hadProfanity: boolean }
  | { allowed: false; reason: ScopeBlockReason; maskedQuestion: string; reply: string }

const CHAR_CLASS: Record<string, string> = {
  a: '[a@4*]',
  e: '[e3*]',
  i: '[i1!*]',
  o: '[o0*]',
  s: '[s$5*]',
  u: '[uv*]',
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function buildTermRegex(term: string): RegExp {
  const clean = term.trim().toLowerCase()
  if (clean.includes(' ')) {
    const words = clean.split(/\s+/).map(escapeRegExp)
    return new RegExp(`(?<![\\p{L}\\p{N}])${words.join('\\s+')}(?![\\p{L}\\p{N}])`, 'giu')
  }
  const letters = [...clean]
  const stem = letters
    .map((ch) => `${CHAR_CLASS[ch] ?? escapeRegExp(ch)}+`)
    .join('[*._-]*')
  // Also match simple asterisk-censored forms like f**k or s**t when length >= 4.
  const first = escapeRegExp(letters[0] ?? '')
  const last = escapeRegExp(letters[letters.length - 1] ?? '')
  const starred =
    letters.length >= 4
      ? `|${first}[*._@$!]{${letters.length - 2}}${last}`
      : ''
  return new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${stem}${starred})(?:e?s|ed|ing|er|ers|y|head|face|bag)?(?![\\p{L}\\p{N}])`,
    'giu',
  )
}

function collectSafeRanges(text: string, safePhrases: readonly string[]): [number, number][] {
  const ranges: [number, number][] = []
  const lower = text.toLowerCase()
  for (const phrase of safePhrases) {
    const target = phrase.toLowerCase()
    let from = 0
    while (from < lower.length) {
      const idx = lower.indexOf(target, from)
      if (idx < 0) break
      ranges.push([idx, idx + target.length])
      from = idx + target.length
    }
  }
  return ranges
}

function overlapsSafe(start: number, end: number, safeRanges: readonly [number, number][]): boolean {
  return safeRanges.some(([s, e]) => start < e && end > s)
}

function maskMatches(text: string, regexes: readonly RegExp[], maskChar: string, safeRanges: readonly [number, number][]): { text: string; hit: boolean } {
  let hit = false
  let current = text
  for (const rx of regexes) {
    rx.lastIndex = 0
    current = current.replace(rx, (match: string, offset: number) => {
      if (overlapsSafe(offset, offset + match.length, safeRanges)) return match
      hit = true
      return maskChar.repeat(Math.max(3, match.length))
    })
  }
  return { text: current, hit }
}

type CompiledGuard = {
  profanity: RegExp[]
  explicit: RegExp[]
  injections: RegExp[]
  offTopic: RegExp[]
  domain: RegExp[]
}

const compiledCache = new WeakMap<ScopeGuardConfig, CompiledGuard>()

function compileGuard(guard: ScopeGuardConfig): CompiledGuard {
  const cached = compiledCache.get(guard)
  if (cached) return cached
  const compiled: CompiledGuard = {
    profanity: guard.profanityTerms.map(buildTermRegex),
    explicit: guard.explicitTerms.map(buildTermRegex),
    injections: guard.injectionPatterns.map((p) => new RegExp(p, 'i')),
    offTopic: guard.offTopicPatterns.map((p) => new RegExp(p, 'i')),
    domain: guard.domainTerms.map((t) => new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(t)}(?![\\p{L}\\p{N}])`, 'iu')),
  }
  compiledCache.set(guard, compiled)
  return compiled
}

/**
 * Masks foul and explicit words in user text before rendering or forwarding to AI providers.
 */
export function sanitizeUserQuestion(
  question: string,
  guard: ScopeGuardConfig,
): { maskedQuestion: string; hadProfanity: boolean; hadExplicit: boolean } {
  const compiled = compileGuard(guard)
  const safeExplicit = collectSafeRanges(question, guard.safePhrases)
  const exp = maskMatches(question, compiled.explicit, guard.maskChar, safeExplicit)
  const safeProf = collectSafeRanges(exp.text, guard.safePhrases)
  const prof = maskMatches(exp.text, compiled.profanity, guard.maskChar, safeProf)
  return {
    maskedQuestion: prof.text,
    hadProfanity: prof.hit,
    hadExplicit: exp.hit,
  }
}

/**
 * Evaluates whether a question stays inside SpaceLoom's clean astronomy scope before spending LLM tokens.
 */
export function evaluateQuestionScope(question: string, guard: ScopeGuardConfig, subjectName: string): ScopeEvaluation {
  const { maskedQuestion, hadProfanity, hadExplicit } = sanitizeUserQuestion(question, guard)
  const compiled = compileGuard(guard)

  if (hadExplicit) {
    return { allowed: false, reason: 'explicit', maskedQuestion, reply: guard.messages.explicitBlocked }
  }

  if (compiled.injections.some((rx) => rx.test(maskedQuestion))) {
    return { allowed: false, reason: 'injection', maskedQuestion, reply: guard.messages.injectionBlocked }
  }

  const subjectRegex = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(subjectName)}(?![\\p{L}\\p{N}])`, 'iu')
  const hasDomain = subjectRegex.test(maskedQuestion) || compiled.domain.some((rx) => rx.test(maskedQuestion))

  if (hadProfanity) {
    // Allow genuine astronomy questions after masking profanity, but block empty/purely abusive messages.
    const alphaWords = maskedQuestion.replace(/\*/g, '').match(/[\p{L}]+/gu) ?? []
    if (!hasDomain || alphaWords.length < 3) {
      return { allowed: false, reason: 'profanity', maskedQuestion, reply: guard.messages.profanityBlocked }
    }
  }

  if (compiled.offTopic.some((rx) => rx.test(maskedQuestion))) {
    return { allowed: false, reason: 'off_topic', maskedQuestion, reply: guard.messages.offTopicBlocked }
  }

  // Multi-word non-astronomy queries with zero space/SpaceLoom signal are rejected before calling any LLM.
  const words = maskedQuestion.trim().split(/\s+/).filter(Boolean)
  if (!hasDomain && words.length >= 3) {
    return { allowed: false, reason: 'off_topic', maskedQuestion, reply: guard.messages.offTopicBlocked }
  }

  return { allowed: true, maskedQuestion, hadProfanity }
}
