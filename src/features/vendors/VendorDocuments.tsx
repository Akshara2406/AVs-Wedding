import { useCallback, useEffect, useRef, useState } from 'react'
import { FileText, Paperclip, Trash2, Upload } from 'lucide-react'
import { openStoredFile } from '../../lib/api'
import { errorMessage } from '../../lib/validations'
import { useAction } from '../../hooks/useAction'
import { useConfirm, useToast } from '../../hooks/uiContext'
import type { VendorDocument } from '../../types'
import { addVendorDocument, listVendorDocuments, removeVendorDocument } from './vendorService'

type Props = { vendorId: string; canEdit: boolean; onLoaded?: (docs: VendorDocument[]) => void }

export default function VendorDocuments({ vendorId, canEdit, onLoaded }: Props) {
  const [docs, setDocs] = useState<VendorDocument[]>([])
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const { run, busy } = useAction()
  const confirm = useConfirm()
  const toast = useToast()

  const [version, setVersion] = useState(0)
  const load = useCallback(async () => { setVersion((v) => v + 1) }, [])
  useEffect(() => {
    let on = true
    listVendorDocuments(vendorId)
      .then((d) => { if (on) { setDocs(d); onLoaded?.(d); setError('') } })
      .catch((e) => { if (on) setError(`Documents unavailable: ${errorMessage(e)}`) })
    return () => { on = false }
  }, [vendorId, onLoaded, version])

  const upload = async (file: File | undefined) => {
    if (!file) return
    if (await run(() => addVendorDocument(vendorId, file), 'Document attached.')) await load()
    if (input.current) input.current.value = ''
  }
  const remove = async (d: VendorDocument) => {
    if (await confirm({ title: 'Remove document?', message: `"${d.name}" will be permanently deleted.`, danger: true, confirmLabel: 'Remove' })) {
      if (await run(() => removeVendorDocument(d), 'Document removed.')) await load()
    }
  }
  const open = async (d: VendorDocument) => { try { await openStoredFile(d.file_path) } catch (e) { toast(errorMessage(e), 'error') } }

  return (
    <section className="subsection">
      <div className="card-head">
        <div><p className="eyebrow">CONTRACTS &amp; FILES</p><h3>Documents</h3></div>
        {canEdit && <>
          <input ref={input} type="file" hidden accept="application/pdf,image/jpeg,image/png,image/webp,image/heic" onChange={(e) => void upload(e.target.files?.[0])} />
          <button className="btn btn-secondary btn-sm" type="button" disabled={busy} onClick={() => input.current?.click()}><Upload size={15} /> Attach file</button>
        </>}
      </div>
      {error && <p className="feedback warning">{error}</p>}
      {!error && docs.length === 0 && <div className="state-box compact"><FileText size={20} /><p>No contracts or documents attached.</p></div>}
      <div className="row" style={{ gap: 8 }}>
        {docs.map((d) => (
          <span key={d.id} className="attachment">
            <button className="link-btn" style={{ textDecoration: 'none' }} type="button" onClick={() => void open(d)}><Paperclip size={13} style={{ display: 'inline', verticalAlign: -2 }} /> {d.name}</button>
            {canEdit && <button className="icon-btn plain" style={{ width: 24, height: 24 }} type="button" onClick={() => void remove(d)} aria-label={`Remove ${d.name}`}><Trash2 size={13} /></button>}
          </span>
        ))}
      </div>
    </section>
  )
}
