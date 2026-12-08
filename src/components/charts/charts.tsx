import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { compactMoney, money } from '../../lib/utils/format'

import { colorAt } from '../../lib/chartColors'

type TipProps = { active?: boolean; payload?: { name?: string; value?: number; color?: string; payload?: { fill?: string } }[]; label?: string; asMoney?: boolean }
function Tip({ active, payload, label, asMoney = true }: TipProps) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tip">
      {label && <strong>{label}</strong>}
      {payload.map((p, i) => (
        <div key={i}>{p.name}: <b>{asMoney ? money(p.value) : p.value}</b></div>
      ))}
    </div>
  )
}

const axis = { fill: 'var(--muted)', fontSize: 11 }

export function NoData({ text = 'Nothing to chart yet.' }: { text?: string }) {
  return <div className="state-box compact" style={{ height: '100%', justifyContent: 'center' }}><p>{text}</p></div>
}

export type Series = { key: string; name: string; color?: string }

export function GroupedBars({ data, series, xKey = 'name', stacked = false, tall }: { data: Record<string, unknown>[]; series: Series[]; xKey?: string; stacked?: boolean; tall?: boolean }) {
  const hasData = data.some((d) => series.some((s) => Number(d[s.key]) > 0))
  return (
    <div className={`chart-box${tall ? ' tall' : ''}`} role="img" aria-label="Bar chart">
      {hasData ? (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey={xKey} tick={axis} tickLine={false} axisLine={false} interval={0} height={40} tickFormatter={(v: string) => (typeof v === 'string' && v.length > 11 ? `${v.slice(0, 10)}…` : v)} />
            <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={compactMoney} width={44} />
            <Tooltip content={<Tip />} cursor={{ fill: 'var(--surface-soft)' }} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            {series.map((s, i) => (
              <Bar key={s.key} dataKey={s.key} name={s.name} stackId={stacked ? 'a' : undefined} fill={s.color ?? colorAt(i)} radius={stacked ? 0 : [5, 5, 0, 0]} maxBarSize={44} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      ) : <NoData />}
    </div>
  )
}

export type Slice = { name: string; value: number }

export function Donut({ data, asMoney = true, centre }: { data: Slice[]; asMoney?: boolean; centre?: string }) {
  const clean = data.filter((d) => d.value > 0)
  const total = clean.reduce((s, d) => s + d.value, 0)
  return (
    <>
      <div className="chart-box" role="img" aria-label="Donut chart" style={{ position: 'relative' }}>
        {clean.length ? (
          <>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={clean} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="86%" paddingAngle={2} stroke="var(--surface)" strokeWidth={2}>
                  {clean.map((_, i) => <Cell key={i} fill={colorAt(i)} />)}
                </Pie>
                <Tooltip content={<Tip asMoney={asMoney} />} />
              </PieChart>
            </ResponsiveContainer>
            {centre && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', textAlign: 'center', fontFamily: 'var(--font-display)', fontSize: 20 }}>{centre}</div>
            )}
          </>
        ) : <NoData />}
      </div>
      {clean.length > 0 && (
        <div className="chart-legend">
          {clean.map((d, i) => (
            <span key={d.name}><i style={{ background: colorAt(i) }} />{d.name} · {asMoney ? money(d.value) : d.value} ({Math.round((d.value / total) * 100)}%)</span>
          ))}
        </div>
      )}
    </>
  )
}
