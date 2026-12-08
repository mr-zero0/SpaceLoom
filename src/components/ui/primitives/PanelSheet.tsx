import { useId, type ReactNode } from 'react'
import { Glass } from 'glisse'
import { useCompact } from '../../../hooks/useMediaQuery'
import { useSpaceStore } from '../../../store/useSpaceStore'

function Chevron({ dir }: { dir: 'left' | 'right' | 'down' }) {
  const rotate = dir === 'left' ? 'rotate-90' : dir === 'right' ? '-rotate-90' : 'rotate-0'
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={`panel-sheet-motion h-3.5 w-3.5 shrink-0 ${rotate}`}>
      <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * Collapsible side panel on tablets and laptops; on phones a smooth bottom sheet
 * starting collapsed so the 3D view keeps the screen until requested.
 */
export function PanelSheet({ title, children }: { title: string; children: ReactNode }) {
  const compact = useCompact()
  const open = useSpaceStore((s) => s.sidebarOpen)
  const setOpen = useSpaceStore((s) => s.setSidebarOpen)
  const panelId = useId()

  if (compact) {
    return (
      // relative z-10: an open sheet covers the walk pad instead of the pad covering its controls; when collapsed, stays compact on bottom-left so floating Ask AI stays clear on bottom-right.
      <div
        className={`pointer-events-auto relative z-10 transition-all ${
          open ? 'w-full' : 'w-fit max-w-[calc(100%-7.5rem)]'
        }`}
      >
        <Glass variant="regular" interactive={!open} className="rounded-panel border border-hairline">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen(!open)}
            className="flex w-full items-center justify-between gap-2.5 px-3.5 py-2.5 font-mono text-micro uppercase text-ink"
          >
            <span>{title}</span>
            <span className="inline-flex items-center gap-1 text-ink-muted">
              {open ? 'Hide' : 'Show'}
              <Chevron dir={open ? 'down' : 'right'} />
            </span>
          </button>
          <div
            id={panelId}
            inert={!open}
            className={`panel-sheet-motion grid ${open ? 'grid-rows-[1fr] opacity-100' : 'pointer-events-none grid-rows-[0fr] opacity-0'}`}
          >
            <div className="overflow-hidden">
              <div className="max-h-[45vh] overflow-y-auto border-t border-hairline [&>section]:max-w-none [&>section]:border-0 [&_section]:max-w-none [&_section]:border-0 [&>.lg-glass]:rounded-none [&>.lg-glass]:border-0">
                {children}
              </div>
            </div>
          </div>
        </Glass>
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 items-start">
      <div
        className={`panel-sheet-motion overflow-hidden whitespace-nowrap ${
          open ? 'pointer-events-none max-w-0 -translate-x-2 opacity-0' : 'pointer-events-auto max-w-60 translate-x-0 opacity-100'
        }`}
      >
        <Glass variant="regular" interactive className="rounded-panel border border-hairline hover:border-hairline-strong">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            aria-hidden={open}
            tabIndex={open ? -1 : undefined}
            onClick={() => setOpen(true)}
            title={`Show ${title.toLowerCase()} ([)`}
            className="flex items-center gap-2 px-3 py-1.5 font-mono text-micro uppercase tracking-wider text-ink"
          >
            <span>{title}</span>
            <Chevron dir="right" />
          </button>
        </Glass>
      </div>

      <div
        id={panelId}
        inert={!open}
        className={`panel-sheet-motion max-h-full ${
          open ? 'pointer-events-auto max-w-[22rem] translate-x-0 overflow-x-hidden overflow-y-auto opacity-100' : 'pointer-events-none max-w-0 -translate-x-6 overflow-hidden opacity-0'
        }`}
      >
        <div className="relative w-[min(20rem,calc(100vw-3rem))] [&_section]:max-w-none [&_section>h2]:pr-8 [&_section>p:first-of-type]:pr-8">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={`Hide ${title.toLowerCase()}`}
            title={`Hide ${title.toLowerCase()} ([)`}
            onClick={() => setOpen(false)}
            className="pointer-events-auto absolute top-3.5 right-3.5 z-10 inline-flex h-6 w-6 items-center justify-center rounded-panel border border-hairline liquid-glass-control text-ink-muted hover:border-hairline-strong hover:text-ink"
          >
            <Chevron dir="left" />
          </button>
          {children}
        </div>
      </div>
    </div>
  )
}
