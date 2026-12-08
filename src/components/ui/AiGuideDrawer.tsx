import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button, Glass, Input } from 'glisse'
import { aiConfig, getBody } from '../../config'
import { getOverview } from '../../data/overviews'
import { splitFollowups } from '../../shared/ask'
import { sanitizeUserQuestion } from '../../shared/scopeGuard'
import { useAskStore } from '../../store/useAskStore'
import { useSpaceStore } from '../../store/useSpaceStore'

function Chips({ items, onPick, disabled }: { items: string[]; onPick: (q: string) => void; disabled: boolean }) {
  if (!items.length) return null
  return (
    <ul aria-label="Follow-up questions" className="mt-2 flex flex-wrap gap-1.5">
      {items.map((q) => (
        <li key={q}>
          <Glass variant="clear" interactive={!disabled} className="rounded-panel border border-hairline hover:border-hairline-strong">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(q)}
              className="px-2.5 py-1 text-left text-xs text-ink-muted hover:text-ink disabled:opacity-40"
            >
              {q}
            </button>
          </Glass>
        </li>
      ))}
    </ul>
  )
}

export default function AiGuideDrawer() {
  const bodyId = useSpaceStore((s) => s.selectedBodyId)
  const tierId = useSpaceStore((s) => s.ageTierId)
  const pov = useSpaceStore((s) => s.pov)
  const setPanel = useSpaceStore((s) => s.setPanel)
  const { turns, ask, cancel } = useAskStore()
  const [question, setQuestion] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const body = getBody(bodyId)
  const tier = aiConfig.tiers.find((t) => t.id === tierId)
  const overview = getOverview(bodyId, tierId)
  const streaming = turns.at(-1)?.status === 'streaming'

  useEffect(() => inputRef.current?.focus(), [])
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [turns])

  const submit = (q: string) => {
    const trimmed = q.trim()
    if (!trimmed || streaming) return
    setQuestion('')
    void ask({ question: trimmed, selectedBodyId: bodyId, activePov: pov, ageTierId: tierId })
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    submit(question)
  }

  return (
    <Glass variant="regular" className="pointer-events-auto ml-auto flex max-h-full w-full max-w-md flex-col rounded-panel border border-hairline">
      <aside aria-label="AI guide" className="flex min-h-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-hairline px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-ink">Guide · {body.name}</h2>
            <p className="font-mono text-micro uppercase text-ink-faint">
              {tier?.label} · ages {tier?.ages}
            </p>
          </div>
          <Button variant="glass" size="sm" onClick={() => setPanel(null)} aria-label="Close guide" className="font-mono text-xs uppercase">
            Esc
          </Button>
        </header>

        <div ref={logRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3" aria-live="polite">
          {overview && (
            <section>
              <p className="text-sm leading-6 text-ink">{overview.text}</p>
              <Chips items={overview.followups} onPick={submit} disabled={streaming} />
            </section>
          )}
          {turns.map((t) => {
            const { answer, followups } = splitFollowups(t.raw)
            return (
              <section key={t.id} className="border-t border-hairline pt-3">
                <p className="font-mono text-micro uppercase text-ink-faint">
                  {getBody(t.bodyId).name} · you asked
                </p>
                <p className="mt-0.5 text-sm text-ink-muted">{t.question}</p>
                {answer && <p className="mt-2 text-sm leading-6 whitespace-pre-line text-ink">{answer}</p>}
                {t.status === 'streaming' && !answer && <p className="mt-2 text-sm text-ink-faint">Checking verified data…</p>}
                {t.status === 'error' && (
                  <p role="alert" className="mt-2 text-sm text-warn">
                    {t.error}
                  </p>
                )}
                {t.status === 'done' && <Chips items={t.followups.length ? t.followups : followups} onPick={submit} disabled={streaming} />}
              </section>
            )
          })}
        </div>

        <form onSubmit={onSubmit} className="flex items-center gap-2 border-t border-hairline p-3">
          <label htmlFor="guide-q" className="sr-only">
            Ask about {body.name}
          </label>
          <Input
            id="guide-q"
            ref={inputRef}
            size="lg"
            clearable={false}
            value={question}
            maxLength={aiConfig.limits.maxQuestionChars}
            onValueChange={(raw) => {
              setQuestion(/[^\p{L}\p{N}]$/u.test(raw) ? sanitizeUserQuestion(raw, aiConfig.scopeGuard).maskedQuestion : raw)
            }}
            onBlur={() => setQuestion((q) => sanitizeUserQuestion(q, aiConfig.scopeGuard).maskedQuestion)}
            placeholder={`Ask about ${body.name} (astronomy & SpaceLoom only)`}
            autoComplete="off"
            className="min-w-0 flex-1 max-w-none"
          />
          {streaming ? (
            <Button variant="glass" size="lg" onClick={cancel} className="shrink-0 font-mono text-xs uppercase">
              Stop
            </Button>
          ) : (
            <Button
              type="submit"
              variant="filled"
              tint="#2f66c4"
              size="lg"
              disabled={!question.trim()}
              className="shrink-0 font-mono text-xs uppercase"
            >
              Ask
            </Button>
          )}
        </form>
      </aside>
    </Glass>
  )
}
