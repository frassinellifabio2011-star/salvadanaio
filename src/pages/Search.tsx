import { ChevronLeft } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { TxRow } from '../components/ui'
import { catOf, euro } from '../lib/money'
import { useTxs } from '../lib/store'

/** Cerca tra i movimenti: per nota, categoria o importo */
export function Search() {
  const txs = useTxs()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const n = q.trim().toLowerCase().replace('€', '').trim()
  const list = n
    ? txs.filter((t) => (t.note ?? '').toLowerCase().includes(n) || catOf(t.cat).name.toLowerCase().includes(n) || euro(t.amount).startsWith(n.replace('.', ',')))
    : []
  const tot = list.reduce((a, t) => a + (t.kind === 'out' ? t.amount : 0), 0)
  return (
    <div className="page">
      <header className="trip-head">
        <Link to="/" className="icon-btn" aria-label="Indietro">
          <ChevronLeft />
        </Link>
        <input className="input" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca: pizza, carte, 5,50…" aria-label="Cerca" />
      </header>
      {n && (
        <p className="hint">
          {list.length} movimenti{tot ? ` · spesi in tutto ${euro(tot)}` : ''}
        </p>
      )}
      <div className="list">
        {list.slice(0, 100).map((t) => (
          <TxRow key={t.id} t={t} onClick={() => nav(`/movimento/${t.id}`)} />
        ))}
      </div>
    </div>
  )
}
