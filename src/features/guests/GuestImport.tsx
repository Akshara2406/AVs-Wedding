import { useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { Badge } from '../../components/common/ui'
import Modal from '../../components/modals/Modal'
import { useAction } from '../../hooks/useAction'
import { useWedding } from '../../hooks/dataContext'
import { errorMessage } from '../../lib/validations'
import { downloadTemplate, importGuests, parseGuestCsv, type ImportRow } from './guestService'

export default function GuestImport({ onClose }: { onClose: () => void }) {
  const { data } = useWedding()
  const { run, busy } = useAction()
  const [rows, setRows] = useState<ImportRow[] | null>(null)
  const [error, setError] = useState('')
  const [skipDupes, setSkipDupes] = useState(true)
  const input = useRef<HTMLInputElement>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setError(''); setRows(null)
    if (file.size > 2 * 1024 * 1024) { setError('Please choose a CSV file smaller than 2 MB.'); return }
    try { setRows(parseGuestCsv(await file.text(), data.events, data.guests)) }
    catch (e) { setError(errorMessage(e)) }
  }

  const valid = (rows ?? []).filter((r) => !r.error && !(skipDupes && r.duplicate))
  const invalid = (rows ?? []).filter((r) => r.error).length
  const dupes = (rows ?? []).filter((r) => r.duplicate && !r.error).length

  const doImport = async () => {
    if (await run(() => importGuests(valid), `${valid.length} guest${valid.length === 1 ? '' : 's'} imported.`)) onClose()
  }

  return (
    <Modal size="lg" eyebrow="GUEST MANAGEMENT" title="Import guests from CSV" onClose={onClose} locked={busy}
      subtitle="Columns: Name (required), Phone, Email, Address, Family/Group, Accompanying guests, Notes, RSVP, Events (separate several events with ;)."
      footer={<>
        <button className="btn btn-secondary" type="button" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="btn btn-primary" type="button" onClick={() => void doImport()} disabled={busy || valid.length === 0}>{busy ? 'Importing…' : `Import ${valid.length} guest${valid.length === 1 ? '' : 's'}`}</button>
      </>}>
      <div className="row" style={{ marginBottom: 14 }}>
        <input ref={input} type="file" accept=".csv,text/csv" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
        <button className="btn btn-secondary" type="button" onClick={() => input.current?.click()}><Upload size={16} /> Choose CSV file</button>
        <button className="btn btn-ghost" type="button" onClick={downloadTemplate}><Download size={16} /> Download template</button>
      </div>
      {error && <p className="feedback error" role="alert">{error}</p>}
      {rows && (
        <>
          <p className="feedback info" style={{ marginBottom: 12 }}>
            {rows.length} row(s) read · {invalid} invalid · {dupes} look like existing guests.
            <label className="check" style={{ marginLeft: 12 }}><input type="checkbox" checked={skipDupes} onChange={(e) => setSkipDupes(e.target.checked)} /> Skip duplicates</label>
          </p>
          <div className="table-wrap" style={{ maxHeight: 320, overflow: 'auto' }}>
            <table className="data-table">
              <thead><tr><th>Line</th><th>Name</th><th>Contact</th><th>Events</th><th>Result</th></tr></thead>
              <tbody>
                {rows.slice(0, 200).map((r) => (
                  <tr key={r.line}>
                    <td>{r.line}</td><td>{r.values.name || '—'}</td><td>{r.values.email || r.values.phone || '—'}</td>
                    <td>{r.eventIds.length} matched{r.unknownEvents.length > 0 && <span className="cell-sub over">Unknown: {r.unknownEvents.join(', ')}</span>}</td>
                    <td>{r.error ? <Badge tone="danger">{r.error}</Badge> : r.duplicate ? <Badge tone="warning">Duplicate</Badge> : <Badge tone="success">Ready</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 200 && <p className="muted" style={{ marginTop: 8, fontSize: 12 }}>Showing the first 200 rows; all valid rows will be imported.</p>}
        </>
      )}
    </Modal>
  )
}
