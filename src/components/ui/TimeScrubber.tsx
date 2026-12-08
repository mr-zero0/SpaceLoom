import { Button, Select } from 'glisse'
import { sceneConfig } from '../../config'
import { formatSimDate } from '../../lib/format'
import { usePolled } from '../../hooks/usePolled'
import { simDateNow, useSpaceStore } from '../../store/useSpaceStore'

const { ratePresets, minDate, maxDate } = sceneConfig.time

/** datetime-local works in local time; convert at the boundary and keep the store in UTC ms. */
const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)

export function TimeScrubber() {
  const timeRate = useSpaceStore((s) => s.timeRate)
  const resumeRate = useSpaceStore((s) => s.resumeRate)
  const setTimeRate = useSpaceStore((s) => s.setTimeRate)
  const togglePause = useSpaceStore((s) => s.togglePause)
  const jumpTo = useSpaceStore((s) => s.jumpTo)
  const resetToNow = useSpaceStore((s) => s.resetToNow)
  const date = usePolled(simDateNow, [])
  const paused = timeRate === 0
  const shownRate = paused ? resumeRate : timeRate
  const rateItems = ratePresets.map((p) => ({ value: String(p.rate), label: p.label }))

  return (
    <div role="group" aria-label="Simulation time" className="flex flex-wrap items-center gap-2">
      <Button
        variant="glass"
        size="sm"
        onClick={togglePause}
        aria-label={paused ? 'Play' : 'Pause'}
        className="w-16 font-mono text-micro uppercase"
      >
        {paused ? 'Play' : 'Pause'}
      </Button>
      <Select
        size="sm"
        aria-label="Time rate"
        value={String(shownRate)}
        onValueChange={(v) => setTimeRate(Number(v))}
        items={rateItems}
        className="font-mono text-micro uppercase"
      />
      <input
        type="datetime-local"
        aria-label="Jump to date"
        value={toLocalInput(date)}
        min={toLocalInput(new Date(minDate))}
        max={toLocalInput(new Date(maxDate))}
        onChange={(e) => {
          const ms = Date.parse(e.target.value)
          if (Number.isFinite(ms)) jumpTo(ms)
        }}
        className="rounded-panel border border-hairline liquid-glass-control px-2 py-1 font-mono text-micro text-ink tabular-nums [color-scheme:dark]"
      />
      <Button variant="glass" size="sm" onClick={resetToNow} className="font-mono text-micro uppercase">
        Now
      </Button>
      <output aria-live="off" className="sr-only">
        {formatSimDate(date)}
      </output>
    </div>
  )
}
