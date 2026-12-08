import { useMemo } from 'react'
import { Download, Printer } from 'lucide-react'
import { Donut, GroupedBars } from '../../components/charts/charts'
import { ErrorState, LoadingState, PageHeader } from '../../components/common/ui'
import { useWedding } from '../../hooks/dataContext'
import { downloadCsv } from '../../lib/utils/csv'
import { formatDate, money, todayISO } from '../../lib/utils/format'
import { buildReports, type ReportTableData } from './reportData'

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

function ReportCard({ report, children }: { report: ReportTableData; children?: React.ReactNode }) {
  const isMoney = (i: number) => report.moneyCols?.includes(i)
  const fmt = (v: unknown, i: number) => (v === null || v === undefined || v === '' ? '—' : isMoney(i) && typeof v === 'number' ? money(v) : String(v))
  const isNum = (v: unknown) => typeof v === 'number'
  return (
    <section className="card report-card">
      <div className="card-head">
        <div><p className="eyebrow">{report.eyebrow}</p><h3>{report.title}</h3></div>
        <button className="btn btn-secondary btn-sm no-print" type="button" onClick={() => downloadCsv(`${slug(report.title)}.csv`, report.headers, report.footer ? [...report.rows, report.footer] : report.rows)}><Download size={14} /> CSV</button>
      </div>
      {children}
      {report.rows.length === 0 ? <p className="muted">{report.empty}</p> : (
        <div className="table-wrap responsive" style={{ border: 0 }}>
          <table className="data-table">
            <thead><tr>{report.headers.map((h, i) => <th key={h} className={isMoney(i) || (i > 0 && isNum(report.rows[0][i])) ? 'right' : ''}>{h}</th>)}</tr></thead>
            <tbody>{report.rows.map((r, ri) => (
              <tr key={ri}>{r.map((c, i) => <td key={i} data-label={report.headers[i]} className={`${i === 0 ? 'cell-title ' : ''}${isMoney(i) || (i > 0 && isNum(c)) ? 'right num' : ''}`}>{i === 0 ? <span className="cell-main">{fmt(c, i)}</span> : fmt(c, i)}</td>)}</tr>
            ))}</tbody>
            {report.footer && <tfoot><tr>{report.footer.map((c, i) => <td key={i} data-label={report.headers[i]} className={isMoney(i) || (i > 0 && isNum(c)) ? 'right num' : ''}>{fmt(c, i)}</td>)}</tr></tfoot>}
          </table>
        </div>
      )}
    </section>
  )
}

export default function ReportsPage() {
  const { data, finance, loaded, loading, error, reload } = useWedding()
  const reports = useMemo(() => buildReports(data, finance), [data, finance])

  if (!loaded && loading) return <div className="page"><LoadingState text="Preparing reports…" /></div>
  if (!loaded && error) return <div className="page"><ErrorState message={error} onRetry={() => void reload()} /></div>

  const by = (id: string) => reports.find((r) => r.id === id)!
  const eventRows = finance.byEvent.filter((e) => e.eventId).map((e) => ({ ...e, name: data.events.find((x) => x.id === e.eventId)?.name ?? 'Event' }))

  const exportAll = () => reports.forEach((r, i) => window.setTimeout(() => downloadCsv(`${slug(r.title)}.csv`, r.headers, r.footer ? [...r.rows, r.footer] : r.rows), i * 250))

  return (
    <div className="page">
      <PageHeader eyebrow="THE FULL PICTURE" title="Reports & analytics" lede="Financial, guest and planning reports calculated live from your data. Export any table as CSV, or print the page and choose “Save as PDF”."
        actions={<>
          <button className="btn btn-secondary" type="button" onClick={exportAll}><Download size={16} /> Export all CSV</button>
          <button className="btn btn-primary" type="button" onClick={() => window.print()}><Printer size={16} /> Print / Save PDF</button>
        </>} />

      <div className="print-only" style={{ marginBottom: 16 }}>
        <h2>{data.settings.wedding_name} — Reports</h2>
        <p>Generated {formatDate(todayISO())}</p>
      </div>

      <div className="stack">
        <ReportCard report={by('summary')} />
        <ReportCard report={by('events')}>
          <GroupedBars data={eventRows} series={[{ key: 'budget', name: 'Budget' }, { key: 'committed', name: 'Actual' }, { key: 'paid', name: 'Paid' }]} />
        </ReportCard>
        <ReportCard report={by('vendors')} />
        <ReportCard report={by('outstanding')} />
        <ReportCard report={by('paidby')} />
        <ReportCard report={by('categories')}>
          <Donut data={finance.byCategory.map((c) => ({ name: c.category, value: c.committed }))} />
          <div style={{ height: 12 }} />
        </ReportCard>
        <ReportCard report={by('bva')} />
        <ReportCard report={by('guests')} />
        <ReportCard report={by('tasks')} />
        <ReportCard report={by('paydeadlines')} />
        <ReportCard report={by('taskdeadlines')} />
      </div>
    </div>
  )
}
