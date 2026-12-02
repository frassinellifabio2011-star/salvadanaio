import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Keypad, Sheet, toast } from '../components/ui'
import { catOf, catsFor, euro, monthOf, monthlyFixed, pressKey, signed, toCents, today, upcomingRecurring, type Kind, type Recurring } from '../lib/money'
import { deleteRecurring, saveRecurring, useRecurring } from '../lib/store'

const MONTHS = ['GEN', 'FEB', 'MAR', 'APR', 'MAG', 'GIU', 'LUG', 'AGO', 'SET', 'OTT', 'NOV', 'DIC']

/** Spese e entrate fisse: si segnano da sole ogni mese */
export function Fixed() {
  const rec = useRecurring()
  const [form, setForm] = useState<Recurring | 'new'>()
  const total = monthlyFixed(rec)
  const next = upcomingRecurring(rec)
  const soon = next.find((u) => u.r.kind === 'out' && u.days <= 3)

  return (
    <div className="page">
      <header className="top">
        <h1>Spese fisse</h1>
        <button className="btn-yellow" onClick={() => setForm('new')}>
          + Nuova
        </button>
      </header>

      <section className="balance tilt-l" aria-label="Totale al mese">
        <div className="fixed-total">
          <span>Ogni mese</span>
          <span className="big num">
            {total < 0 ? '−' : '+'}
            {euro(Math.abs(total))}
          </span>
        </div>
      </section>
      <p className="hint">Si segnano da sole il giorno giusto. Se ne togli una dall'elenco del mese, quel mese non torna.</p>

      {rec.length === 0 && <p className="empty">Aggiungi gli abbonamenti (Netflix, telefono…) e le entrate fisse come la paghetta.</p>}
      <div className="list">
        {next.map(({ r, date }) => (
          <button key={r.id} className="fixed-row" onClick={() => setForm(r)}>
            <span className="cal-box" style={{ background: catOf(r.cat).color }}>
              <b>{Number(date.slice(8, 10))}</b>
              <small>{MONTHS[Number(date.slice(5, 7)) - 1]}</small>
            </span>
            <span className="tx-main">
              <b>{r.name}</b>
              <small>ogni mese · {catOf(r.cat).name}</small>
            </span>
            <b className={`tx-amount ${r.kind}`}>{signed(r.amount, r.kind)}</b>
          </button>
        ))}
      </div>

      {soon && (
        <div className="notice pink">
          <b>{soon.r.name}</b> si rinnova {soon.days === 0 ? 'oggi' : soon.days === 1 ? 'domani' : `tra ${soon.days} giorni`}: lo usi ancora? Se no, disdicilo prima.
        </div>
      )}

      {form && <FixedForm rec={form === 'new' ? undefined : form} onClose={() => setForm(undefined)} />}
    </div>
  )
}

function FixedForm({ rec, onClose }: { rec?: Recurring; onClose: () => void }) {
  const [kind, setKind] = useState<Kind>(rec?.kind ?? 'out')
  const [name, setName] = useState(rec?.name ?? '')
  const [value, setValue] = useState(rec ? (rec.amount / 100).toFixed(2).replace('.', ',') : '')
  const [cat, setCat] = useState(rec?.cat ?? (kind === 'out' ? 'abbonamenti' : 'paghetta'))
  const [day, setDay] = useState(String(rec?.day ?? Math.min(28, new Date().getDate())))
  // mentre si scrive il nome c'è la tastiera del telefono: il tastierino dell'importo si nasconde
  const [typing, setTyping] = useState(false)
  const cats = catsFor(kind)
  const chosen = cats.some((c) => c.id === cat) ? cat : cats[0].id

  const save = async () => {
    const cents = toCents(value)
    const d = Math.min(28, Math.max(1, Number(day) || 1))
    if (!name.trim() || !cents) return toast('Scrivi nome e importo')
    await saveRecurring({ id: rec?.id, name: name.trim(), kind, amount: cents, cat: chosen, day: d, start: rec?.start ?? monthOf(today()) })
    toast(rec ? 'Modificata' : 'Aggiunta: si segnerà da sola')
    onClose()
  }
  return (
    <Sheet title={rec ? 'Modifica' : 'Nuova spesa fissa'} onClose={onClose}>
      <div className="switch wide" role="radiogroup" aria-label="Tipo">
        <button role="radio" aria-checked={kind === 'out'} className={kind === 'out' ? 'on out' : ''} onClick={() => setKind('out')}>
          Spesa
        </button>
        <button role="radio" aria-checked={kind === 'in'} className={kind === 'in' ? 'on in' : ''} onClick={() => setKind('in')}>
          Entrata
        </button>
      </div>
      <label className="field">
        <span>Nome</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onFocus={() => setTyping(true)}
          onBlur={() => setTyping(false)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          enterKeyHint="done"
          placeholder={kind === 'out' ? 'es. Netflix' : 'es. Paghetta'}
        />
      </label>
      <div className="field-row">
        <label className="field">
          <span>Giorno del mese</span>
          <select value={day} onChange={(e) => setDay(e.target.value)}>
            {Array.from({ length: 28 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
        <div className="field">
          <span>Importo</span>
          <div className="amount-mini num">{value || '0'} €</div>
        </div>
      </div>
      <div className="chips">
        {cats.map((c) => (
          <button key={c.id} className={`chip ${chosen === c.id ? 'on' : ''}`} style={chosen === c.id ? { background: c.color } : undefined} onClick={() => setCat(c.id)}>
            {c.name}
          </button>
        ))}
      </div>
      {!typing && <Keypad onKey={(k) => setValue((s) => pressKey(s, k))} />}
      <div className="row gap">
        <button className="btn-main grow" onClick={save}>
          Salva
        </button>
        {rec && (
          <button
            className="icon-btn big"
            aria-label="Elimina"
            onClick={async () => {
              if (!confirm(`Eliminare "${rec.name}"? I movimenti già segnati restano.`)) return
              await deleteRecurring(rec.id)
              onClose()
            }}
          >
            <Trash2 />
          </button>
        )}
      </div>
    </Sheet>
  )
}
