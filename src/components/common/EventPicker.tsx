import type { EventRecord } from '../../types'

export type EventSelection = { all_events: boolean; event_ids: string[] }

type Props = {
  events: EventRecord[]
  value: EventSelection
  onChange: (v: EventSelection) => void
  /** Text shown when nothing is picked. */
  noneHint: string
  allLabel?: string
}

/** Pick "all events", or any combination of events (one, two, …). */
export default function EventPicker({ events, value, onChange, noneHint, allLabel = 'All events' }: Props) {
  const toggle = (id: string) => onChange({
    all_events: false,
    event_ids: value.event_ids.includes(id) ? value.event_ids.filter((x) => x !== id) : [...value.event_ids, id],
  })
  return (
    <>
      <div className="chips" role="group" aria-label="Events">
        <button type="button" className="chip" aria-pressed={value.all_events} onClick={() => onChange({ all_events: !value.all_events, event_ids: [] })}>{allLabel}</button>
        {!value.all_events && events.map((ev) => (
          <button key={ev.id} type="button" className="chip" aria-pressed={value.event_ids.includes(ev.id)} onClick={() => toggle(ev.id)}>{ev.name}</button>
        ))}
      </div>
      {!value.all_events && value.event_ids.length === 0 && <span className="muted" style={{ fontSize: 12, display: 'block', marginTop: 6 }}>{noneHint}</span>}
    </>
  )
}
