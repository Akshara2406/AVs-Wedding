import { useState } from 'react'
import { Save } from 'lucide-react'
import { Progress } from '../../components/common/ui'
import { useAction } from '../../hooks/useAction'
import { BUDGET_CATEGORIES } from '../../lib/constants'
import { normalizeCategory } from '../../lib/finance'
import { money, pct } from '../../lib/utils/format'
import { useWedding } from '../../hooks/dataContext'
import { saveCategoryBudgetValue, saveEventBudget, saveOverallBudget } from './financeService'

/** Small inline "edit a number" control used by the budget tables. */
function BudgetInput({ initial, label, onSave, busy }: { initial: number; label: string; onSave: (v: string) => Promise<boolean>; busy: boolean }) {
  const [value, setValue] = useState(initial ? String(initial) : '')
  const dirty = value !== (initial ? String(initial) : '')
  return (
    <span className="row" style={{ gap: 6, flexWrap: 'nowrap', justifyContent: 'flex-end' }}>
      <input className="input" style={{ width: 130, minHeight: 38 }} type="number" inputMode="decimal" min="0" value={value} onChange={(e) => setValue(e.target.value)} aria-label={label} placeholder="Not set" />
      <button className="btn btn-secondary btn-sm" type="button" disabled={!dirty || busy} onClick={() => void onSave(value)} aria-label={`Save ${label}`}><Save size={14} /></button>
    </span>
  )
}

export default function BudgetEditor({ canEdit }: { canEdit: boolean }) {
  const { data, finance } = useWedding()
  const { run, busy } = useAction()
  const t = finance.totals
  const catSet = [...new Set([...BUDGET_CATEGORIES.map(String), ...finance.byCategory.map((c) => c.category).filter((c) => c !== 'Uncategorised')])]
  const catMap = new Map(finance.byCategory.map((c) => [c.category, c]))

  return (
    <div className="stack">
      <section className="card">
        <div className="card-head"><div><p className="eyebrow">OVERALL</p><h3>Wedding budget</h3></div></div>
        <div className="row-between" style={{ alignItems: 'flex-end' }}>
          <div>
            <p className="muted" style={{ fontSize: 13 }}>{data.settings.total_budget == null ? `Not set — using the sum of event budgets (${money(t.eventBudgets)}).` : 'Your total wedding budget.'}</p>
            <p className="stat-value" style={{ marginTop: 4 }}>{money(t.budget)}</p>
          </div>
          {canEdit ? <BudgetInput key={String(data.settings.total_budget)} initial={data.settings.total_budget ?? 0} label="Overall wedding budget" busy={busy}
            onSave={(v) => run(() => saveOverallBudget(v), 'Overall budget saved.')} /> : null}
        </div>
        <div style={{ marginTop: 16 }}><Progress value={pct(t.committed, t.budget)} tone={t.overBudget ? 'danger' : undefined} label={`${money(t.committed)} committed of ${money(t.budget)}`} right={t.overBudget ? `${money(t.committed - t.budget)} over` : `${money(t.remaining)} left`} /></div>
      </section>

      <section className="card">
        <div className="card-head"><div><p className="eyebrow">PER CELEBRATION</p><h3>Event budgets</h3></div></div>
        <div className="table-wrap responsive" style={{ border: 0 }}>
          <table className="data-table">
            <thead><tr><th>Event</th><th className="right">Budget</th><th className="right">Spent</th><th className="right">Remaining</th><th className="right">Set budget</th></tr></thead>
            <tbody>
              {finance.byEvent.filter((e) => e.eventId).map((e) => {
                const ev = data.events.find((x) => x.id === e.eventId)!
                return (
                  <tr key={ev.id}>
                    <td className="cell-title" data-label="Event"><span className="cell-main">{ev.name}</span>{e.overBudget && <span className="over cell-sub">Over budget</span>}</td>
                    <td className="right num" data-label="Budget">{money(e.budget)}</td><td className="right num" data-label="Spent">{money(e.committed)}</td>
                    <td className={`right num ${e.remaining < 0 ? 'over' : ''}`} data-label="Remaining">{money(e.remaining)}</td>
                    <td className="right" data-label="Set budget">{canEdit ? <BudgetInput key={`${ev.id}-${ev.budget}`} initial={ev.budget} label={`${ev.name} budget`} busy={busy} onSave={(v) => run(() => saveEventBudget(ev.id, v), `${ev.name} budget saved.`)} /> : '—'}</td>
                  </tr>
                )
              })}
              {data.events.length === 0 && <tr><td colSpan={5} className="muted">Create events to set their budgets.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><div><p className="eyebrow">PER CATEGORY</p><h3>Category budgets</h3></div></div>
        <div className="table-wrap responsive" style={{ border: 0 }}>
          <table className="data-table">
            <thead><tr><th>Category</th><th className="right">Budget</th><th className="right">Committed</th><th className="right">Remaining</th><th className="right">Set budget</th></tr></thead>
            <tbody>
              {catSet.map((c) => {
                const row = catMap.get(normalizeCategory(c))
                const budget = data.categoryBudgets.find((b) => normalizeCategory(b.category) === c)?.amount ?? 0
                return (
                  <tr key={c}>
                    <td className="cell-title" data-label="Category"><span className="cell-main">{c}</span>{row?.overBudget && <span className="over cell-sub">Over budget</span>}</td>
                    <td className="right num" data-label="Budget">{budget ? money(budget) : '—'}</td><td className="right num" data-label="Committed">{money(row?.committed)}</td>
                    <td className={`right num ${row && row.overBudget ? 'over' : ''}`} data-label="Remaining">{budget ? money(budget - (row?.committed ?? 0)) : '—'}</td>
                    <td className="right" data-label="Set budget">{canEdit ? <BudgetInput key={`${c}-${budget}`} initial={budget} label={`${c} budget`} busy={busy} onSave={(v) => run(() => saveCategoryBudgetValue(c, v), `${c} budget saved.`)} /> : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
