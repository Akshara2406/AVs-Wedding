import { Children, cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react'

type Props = {
  label: string
  required?: boolean
  hint?: string
  error?: string
  full?: boolean
  children: ReactNode
}

/** Label + control wrapper; wires the label to the control automatically. */
export default function Field({ label, required, hint, error, full, children }: Props) {
  const id = useId()
  const only = Children.count(children) === 1 && isValidElement(children)
  const control = only ? cloneElement(children as ReactElement<{ id?: string }>, { id: (children as ReactElement<{ id?: string }>).props.id ?? id }) : children
  const target = only ? ((children as ReactElement<{ id?: string }>).props.id ?? id) : undefined
  return (
    <div className={`field${full ? ' field-full' : ''}`}>
      <label htmlFor={target}>{label}{required && <span className="req"> *</span>}</label>
      {control}
      {hint && !error && <span className="hint">{hint}</span>}
      {error && <span className="field-error" role="alert">{error}</span>}
    </div>
  )
}
