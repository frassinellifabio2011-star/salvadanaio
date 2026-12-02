import { ArrowRight, ChevronLeft, Plus, Share2, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Sheet, toast } from '../components/ui'
import { euro, settleUp, today, tripBalances } from '../lib/money'
import { addMyShare, deleteTrip, deleteTripExp, saveTrip, useTrip, useTripExps, useTrips } from '../lib/store'

const COLORS = ['#ffd166', '#a9c8ff', '#ff9e85', '#d9c2ff', '#8ee3a8', '#ffd6e0']
const colorOf = (people: string[], p: string) => COLORS[Math.max(0, people.indexOf(p)) % COLORS.length]
const fmtDay = (d?: string) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : '')

/** Elenco dei viaggi */
export function Trips() {
  const trips = useTrips()
  const [form, setForm] = useState(false)
  return (
    <div className="page">
      <header className="top">
        <h1>Viaggi</h1>
        <button className="btn-yellow" onClick={() => setForm(true)}>
          + Nuovo
        </button>
      </header>
      <p className="hint">Le spese di una gita o di una vacanza, anche con amici: chi ha pagato cosa e chi deve quanto a chi.</p>
      {trips.length === 0 && <p className="empty">Nessun viaggio, per ora.</p>}
      <div className="list">
        {trips.map((t, i) => (
          <Link key={t.id} to={`/viaggi/${t.id}`} className="trip-card" style={{ background: COLORS[i % COLORS.length] }}>
            <b>{t.name}</b>
            <small>
              {[t.from && `${fmtDay(t.from)}${t.to ? ` – ${fmtDay(t.to)}` : ''}`, `${t.people.length} ${t.people.length === 1 ? 'persona' : 'persone'}`].filter(Boolean).join(' · ')}
            </small>
          </Link>
        ))}
      </div>
      {form && <TripForm onClose={() => setForm(false)} />}
    </div>
  )
}

function TripForm({ onClose }: { onClose: () => void }) {
  const nav = useNavigate()
  const [name, setName] = useState('')
  const [from, setFrom] = useState(today())
  const [to, setTo] = useState('')
  const [people, setPeople] = useState<string[]>([])
  const [who, setWho] = useState('')
  const add = () => {
    const n = who.trim()
    if (n && n.toLowerCase() !== 'tu' && !people.includes(n)) setPeople([...people, n])
    setWho('')
  }
  const save = async () => {
    if (!name.trim()) return toast('Dai un nome al viaggio')
    const t = await saveTrip({ name: name.trim(), from, to: to || undefined, people: ['Tu', ...people] })
    onClose()
    nav(`/viaggi/${t.id}`)
  }
  return (
    <Sheet title="Nuovo viaggio" onClose={onClose}>
      <label className="field">
        <span>Nome</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="es. Gita a Roma" autoFocus />
      </label>
      <div className="field-row">
        <label className="field">
          <span>Dal</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="field">
          <span>Al</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <div className="field">
        <span>Chi c'è oltre a te</span>
        <form
          className="row gap"
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <input value={who} onChange={(e) => setWho(e.target.value)} placeholder="Nome e invio" />
          <button className="btn-small">Aggiungi</button>
        </form>
        <div className="chips">
          <span className="chip on">Tu</span>
          {people.map((p) => (
            <button key={p} className="chip" onClick={() => setPeople(people.filter((x) => x !== p))} aria-label={`Togli ${p}`}>
              {p} <X />
            </button>
          ))}
        </div>
      </div>
      <button className="btn-main" onClick={save}>
        Crea il viaggio
      </button>
    </Sheet>
  )
}

/** Un viaggio: totali, chi deve a chi, le spese */
export function Trip() {
  const { id } = useParams()
  const trip = useTrip(id)
  const exps = useTripExps(id)
  const nav = useNavigate()
  if (trip === undefined) return <div className="page" />
  if (!trip) return <div className="page">Viaggio non trovato.</div>

  const total = exps.reduce((a, e) => a + e.amount, 0)
  const { net, share } = tripBalances(trip.people, exps)
  const moves = settleUp(net)
  const mine = share.get('Tu') ?? 0

  const shareText = () => {
    const lines = [
      `${trip.name}: speso in tutto ${euro(total)}`,
      ...trip.people.map((p) => `${p}: parte ${euro(share.get(p) ?? 0)}`),
      '',
      'Per pareggiare:',
      ...(moves.length ? moves.map((m) => `${m.from} → ${m.to}: ${euro(m.amount)}`) : ['siamo pari!']),
    ]
    // nel messaggio "Tu" diventa il tuo nome (lo scrivi nelle Impostazioni)
    const text = lines.join('\n').replace(/\bTu\b/g, localStorage.getItem('myName') || 'Io')
    if (navigator.share) navigator.share({ text }).catch(() => {})
    else navigator.clipboard.writeText(text).then(() => toast('Conto copiato'))
  }

  return (
    <div className="page">
      <header className="trip-head">
        <Link to="/viaggi" className="icon-btn" aria-label="Indietro">
          <ChevronLeft />
        </Link>
        <div>
          <h1>{trip.name}</h1>
          <small>
            {[trip.from && `${fmtDay(trip.from)}${trip.to ? ` – ${fmtDay(trip.to)}` : ''}`, `${trip.people.length} persone`].filter(Boolean).join(' · ')}
          </small>
        </div>
        <button
          className="icon-btn"
          aria-label="Elimina viaggio"
          onClick={async () => {
            if (!confirm(`Eliminare "${trip.name}" e le sue spese?`)) return
            await deleteTrip(trip.id)
            nav('/viaggi', { replace: true })
          }}
        >
          <Trash2 />
        </button>
      </header>

      <section className="trip-totals">
        <div className="sticker dark tilt-l">
          <small>Speso in tutto</small>
          <b className="num">{euro(total)}</b>
        </div>
        <div className="sticker yellow tilt-r">
          <small>La tua parte</small>
          <b className="num">{euro(mine)}</b>
        </div>
      </section>

      {trip.people.length > 1 && exps.length > 0 && (
        <section className="box" aria-label="Per pareggiare">
          <h2>Per pareggiare</h2>
          {moves.length === 0 && <p className="muted">Siete pari!</p>}
          {moves.map((m, i) => (
            <div key={i} className="debt">
              <span className="pill" style={{ background: colorOf(trip.people, m.from) }}>
                {m.from}
              </span>
              <ArrowRight aria-label="deve a" />
              <span className="pill" style={{ background: colorOf(trip.people, m.to) }}>
                {m.to}
              </span>
              <b className="num">{euro(m.amount)}</b>
            </div>
          ))}
          <button className="btn-green" onClick={shareText}>
            <Share2 /> Manda il conto nel gruppo
          </button>
        </section>
      )}

      <div className="list">
        {exps.map((e) => (
          <div key={e.id} className="tx-row static">
            <span className="tx-main">
              <b>{e.label}</b>
              <small>
                pagato da {e.paidBy === 'Tu' ? 'te' : e.paidBy}
                {e.split.length ? ` · diviso tra ${e.split.join(', ')}` : ''}
              </small>
            </span>
            <b className="tx-amount">{euro(e.amount)}</b>
            <button className="icon-btn small" aria-label={`Elimina ${e.label}`} onClick={() => confirm(`Eliminare "${e.label}"?`) && deleteTripExp(e.id)}>
              <X />
            </button>
          </div>
        ))}
      </div>

      {mine > 0 && (
        <button
          className="btn-outline"
          onClick={async () => {
            await addMyShare(trip, mine)
            toast(trip.myShareTxId ? 'La tua parte è aggiornata tra le spese' : 'La tua parte è tra le spese del mese')
          }}
        >
          {trip.myShareTxId ? 'Aggiorna la mia parte tra le spese' : `Metti la mia parte (${euro(mine)}) tra le mie spese`}
        </button>
      )}

      <Link to={`/aggiungi?viaggio=${trip.id}`} className="btn-main sticky-bottom">
        <Plus /> Spesa del viaggio
      </Link>
    </div>
  )
}
