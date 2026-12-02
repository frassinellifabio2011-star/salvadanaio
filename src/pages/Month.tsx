import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { TxRow } from '../components/ui'
import { addMonths, catOf, catTrend, euro, monthName, monthOf, monthSummary, today } from '../lib/money'
import { useTxs } from '../lib/store'

/** Il mese: quanto è entrato, quanto è uscito, dove sono finiti i soldi */
export function Month() {
  const txs = useTxs()
  const nav = useNavigate()
  const cur = monthOf(today())
  const [month, setMonth] = useState(cur)
  const m = monthSummary(txs, month)
  const max = m.cats[0]?.amount ?? 1
  const top = m.cats[0]
  const trend = top ? catTrend(txs, month, top.cat) : undefined
  const year = month.slice(0, 4) !== cur.slice(0, 4) ? ` ${month.slice(0, 4)}` : ''

  // movimenti raggruppati per giorno
  const days = new Map<string, typeof m.list>()
  for (const t of m.list) days.set(t.date, [...(days.get(t.date) ?? []), t])

  return (
    <div className="page">
      <header className="month-head">
        <button className="icon-btn" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mese precedente">
          <ChevronLeft />
        </button>
        <h1 className="cap">
          {monthName(month)}
          {year}
        </h1>
        <button className="icon-btn" onClick={() => setMonth(addMonths(month, 1))} disabled={month >= cur} aria-label="Mese successivo">
          <ChevronRight />
        </button>
      </header>

      <section className={`saved tilt-r ${m.saved < 0 ? 'neg' : ''}`} aria-label="Risparmio del mese">
        <div className="saved-label">{m.saved >= 0 ? 'Hai messo da parte' : 'Hai speso più di quanto è entrato'}</div>
        <div className="big num">{euro(Math.abs(m.saved))}</div>
        <div className="saved-row">
          <span>+{euro(m.inc)} entrate</span>
          <span>−{euro(m.out)} uscite</span>
        </div>
      </section>

      {m.cats.length > 0 && (
        <section className="box" aria-label="Dove sono andati i soldi">
          <h2>Dove sono andati</h2>
          {m.cats.map((c) => (
            <div key={c.cat} className="bar-row">
              <div className="bar-top">
                <span>{catOf(c.cat).name}</span>
                <span className="num">{euro(c.amount)}</span>
              </div>
              <span className="bar" aria-hidden="true">
                <i style={{ width: `${Math.max(3, Math.round((c.amount / max) * 100))}%`, background: catOf(c.cat).color }} />
              </span>
            </div>
          ))}
        </section>
      )}
      {top && trend != null && Math.abs(trend) >= 10 && (
        <div className="notice yellow">
          {catOf(top.cat).name}: {trend > 0 ? '+' : ''}
          {trend}% rispetto a {monthName(addMonths(month, -1))}
        </div>
      )}

      {m.list.length === 0 ? (
        <p className="empty">Nessun movimento a {monthName(month)}.</p>
      ) : (
        [...days.entries()].map(([d, list]) => (
          <section key={d} className="block">
            <div className="block-head">
              <h2 className="day">{new Date(d + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
            </div>
            <div className="list">
              {list.map((t) => (
                <TxRow key={t.id} t={t} onClick={() => nav(`/movimento/${t.id}`)} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  )
}
