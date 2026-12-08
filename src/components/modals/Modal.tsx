import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

type Props = {
  title: string
  eyebrow?: string
  subtitle?: string
  size?: 'sm' | 'md' | 'lg'
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  locked?: boolean
}

/** Accessible modal: focus is trapped, Escape closes, body scroll is locked, fits small screens. */
export default function Modal({ title, eyebrow, subtitle, size = 'md', onClose, children, footer, locked }: Props) {
  const titleId = useId()
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose })

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const el = ref.current
    document.body.classList.add('modal-open')
    const focusable = () =>
      Array.from(el?.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])') ?? [])
    if (!el?.contains(document.activeElement)) (el?.querySelector<HTMLElement>('input, select, textarea') ?? focusable()[0])?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !locked) { e.stopPropagation(); closeRef.current() }
      if (e.key === 'Tab') {
        const items = focusable()
        if (!items.length) return
        const first = items[0], last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      window.setTimeout(() => { if (!document.querySelector('.modal-backdrop')) document.body.classList.remove('modal-open') }, 0)
      previous?.focus?.()
    }
  }, [locked])

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !locked) onClose() }}>
      <section ref={ref} className={`modal modal-${size}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="modal-header">
          <div>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <h2 id={titleId}>{title}</h2>
            {subtitle && <p className="modal-subtitle">{subtitle}</p>}
          </div>
          <button className="icon-btn" type="button" onClick={onClose} disabled={locked} aria-label="Close"><X size={19} /></button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-footer">{footer}</footer>}
      </section>
    </div>
  )
}
