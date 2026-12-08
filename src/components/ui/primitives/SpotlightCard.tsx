import { useRef, type HTMLAttributes, type PointerEvent } from 'react'
import { Glass } from 'glisse'

/**
 * Hairline card backed by Glisse Liquid Glass and a subtle pointer-following highlight.
 */
export function SpotlightCard({ className = '', children, ...rest }: HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement>(null)
  const onMove = (e: PointerEvent<HTMLElement>) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    el.style.setProperty('--spot-x', `${e.clientX - r.left}px`)
    el.style.setProperty('--spot-y', `${e.clientY - r.top}px`)
  }
  return (
    <Glass variant="regular" className={`spotlight-card rounded-panel border border-hairline ${className}`}>
      <section ref={ref} onPointerMove={onMove} {...rest}>
        {children}
      </section>
    </Glass>
  )
}
