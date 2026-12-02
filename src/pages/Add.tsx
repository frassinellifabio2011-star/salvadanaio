import { useLiveQuery } from 'dexie-react-hooks'
import { Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { db } from '../db'
import { Keypad, toast } from '../components/ui'
import { catsFor, pressKey, toCents, today, type Kind } from '../lib/money'
import { deleteTx, saveTripExp, saveTx, useTrip } from '../lib/store'

const toInput = (cents: number) => (cents ? (cents / 100).toFixed(2).replace('.', ',').replace(/,00$/, '') : '')

/** Segna una spesa o un'entrata (o la modifica); con ?viaggio=id è una spesa del viaggio */
export function Add() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const tripId = params.get('viaggio') ?? undefined
  const trip = useTrip(tripId)
  const editing = useLiveQuery(() => (id ? db.txs.get(id) : undefined), [id])
  const nav = useNavigate()

  const [kind, setKind] = useState<Kind>(params.get('tipo') === 'in' ? 'in' : 'out')
  const [value, setValue] = useState('')
  // mentre si scrive la nota c'è la tastiera del telefono: il tastierino dell'importo si nasconde
  const [typing, setTyping] = useState(false)
  const [note, setNote] = useState('')
  const [cat, setCat] = useState('')
  const [date, setDate] = useState(today())
  const [paidBy, setPaidBy] = useState('Tu')
  const [split, setSplit] = useState<string[]>([])

  useEffect(() => {
    if (!editing) return
    setKind(editing.kind)
    setValue(toInput(editing.amount))
    setNote(editing.note ?? '')
    setCat(editing.cat)
    setDate(editing.date)
  }, [editing])
  useEffect(() => {
    if (trip) setSplit(trip.people)
  }, [trip])

  const cats = catsFor(kind)
  const chosen = cat && cats.some((c) => c.id === cat) ? cat : cats[0].id
  const cents = toCents(value)

  const save = async () => {
    if (!cents) return toast('Scrivi l’importo')
    if (trip) {
      await saveTripExp({ tripId: trip.id, label: note.trim() || 'Spesa', amount: cents, paidBy, split: split.length === trip.people.length ? [] : split, date })
      toast('Spesa del viaggio segnata')
      return nav(`/viaggi/${trip.id}`, { replace: true })
    }
    await saveTx({ id: editing?.id, createdAt: editing?.createdAt, recId: editing?.recId, kind, amount: cents, cat: chosen, note: note.trim() || undefined, date })
    navigator.vibrate?.(15)
    toast(editing ? 'Modificato' : kind === 'out' ? 'Spesa segnata' : 'Entrata segnata')
    nav(-1)
  }

  return (
    <div className="page add">
      <header className="add-head">
        <button className="icon-btn" onClick={() => nav(-1)} aria-label="Chiudi">
          <X />
        </button>
        {trip ? (
          <h1 className="add-title">{trip.name}</h1>
        ) : (
          <div className="switch" role="radiogroup" aria-label="Tipo">
            <button role="radio" aria-checked={kind === 'out'} className={kind === 'out' ? 'on out' : ''} onClick={() => setKind('out')}>
              Spesa
            </button>
            <button role="radio" aria-checked={kind === 'in'} className={kind === 'in' ? 'on in' : ''} onClick={() => setKind('in')}>
              Entrata
            </button>
          </div>
        )}
        {editing ? (
          <button
            className="icon-btn"
            aria-label="Elimina"
            onClick={async () => {
              if (!confirm('Eliminare questo movimento?')) return
              await deleteTx(editing)
              toast('Eliminato')
              nav(-1)
            }}
          >
            <Trash2 />
          </button>
        ) : (
          <span />
        )}
      </header>

      <section className="amount-card tilt-l" aria-label="Importo">
        <span className="big num">{value || '0'} €</span>
        <label className="note">
          <span className="sr">Nota</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            enterKeyHint="done"
            placeholder={trip ? 'Cosa? (es. pizza)' : 'Nota (facoltativa)'}
            maxLength={60}
          />
        </label>
      </section>

      {trip ? (
        <>
          <div className="chips-label">Ha pagato</div>
          <div className="chips">
            {trip.people.map((p) => (
              <button key={p} className={`chip ${paidBy === p ? 'on' : ''}`} onClick={() => setPaidBy(p)} aria-pressed={paidBy === p}>
                {p}
              </button>
            ))}
          </div>
          <div className="chips-label">Diviso tra</div>
          <div className="chips">
            {trip.people.map((p) => {
              const on = split.includes(p)
              return (
                <button
                  key={p}
                  className={`chip ${on ? 'on' : ''}`}
                  aria-pressed={on}
                  onClick={() => setSplit((s) => (on ? (s.length > 1 ? s.filter((x) => x !== p) : s) : [...s, p]))}
                >
                  {p}
                </button>
              )
            })}
          </div>
        </>
      ) : (
        <div className="chips" aria-label="Categoria">
          {cats.map((c) => (
            <button key={c.id} className={`chip ${chosen === c.id ? 'on' : ''}`} style={chosen === c.id ? { background: c.color } : undefined} onClick={() => setCat(c.id)} aria-pressed={chosen === c.id}>
              {c.name}
            </button>
          ))}
        </div>
      )}

      <label className="date-row">
        <span>Giorno</span>
        <input type="date" value={date} max={trip ? undefined : today()} onChange={(e) => setDate(e.target.value || today())} />
      </label>

      <div className="add-bottom">
        {!typing && <Keypad onKey={(k) => setValue((s) => pressKey(s, k))} />}
        <button className="btn-main" onClick={save}>
          {trip ? 'Salva spesa del viaggio' : editing ? 'Salva modifiche' : kind === 'out' ? 'Salva spesa' : 'Salva entrata'}
        </button>
      </div>
    </div>
  )
}
