import { Search, Settings } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Keypad, TxRow } from '../components/ui'
import { balance, catOf, euro, monthLabel, monthOf, monthSummary, pressKey, toCents, today, upcomingRecurring } from '../lib/money'
import { setStart, useRecurring, useStart, useTxs } from '../lib/store'

/** Oggi: saldo, il mese in breve, le spese di oggi */
export function Home() {
  const txs = useTxs()
  const start = useStart()
  const rec = useRecurring()
  const nav = useNavigate()
  if (!start) return <div className="page" />
  if (start.v == null) return <Welcome />

  const t = today()
  const m = monthSummary(txs, monthOf(t))
  const todays = txs.filter((x) => x.date === t)
  const todayOut = todays.filter((x) => x.kind === 'out').reduce((a, x) => a + x.amount, 0)
  const soon = upcomingRecurring(rec).filter((u) => u.r.kind === 'out' && u.days <= 3)
  const h = new Date().getHours()

  return (
    <div className="page">
      <header className="top">
        <div>
          <small>{h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera'}</small>
          <h1 className="cap">{monthLabel(monthOf(t)).split(' ')[0]}</h1>
        </div>
        <div className="row">
          <Link to="/cerca" className="icon-btn" aria-label="Cerca">
            <Search />
          </Link>
          <Link to="/impostazioni" className="icon-btn" aria-label="Impostazioni">
            <Settings />
          </Link>
        </div>
      </header>

      <section className="balance tilt-l" aria-label="Il tuo saldo">
        <div className="balance-top">
          <span>Su Revolut</span>
        </div>
        <div className="big num">{euro(balance(start.v, txs))}</div>
        <div className="balance-month">
          <span className="in">+{euro(m.inc)} entrate</span>
          <span className="out">−{euro(m.out)} uscite</span>
        </div>
      </section>

      {m.cats.length > 0 && (
        <section className="cat-tiles" aria-label="Dove vanno i soldi questo mese">
          {m.cats.slice(0, 3).map((c) => (
            <Link key={c.cat} to="/mese" className="cat-tile" style={{ background: catOf(c.cat).color }}>
              <span>{catOf(c.cat).name}</span>
              <b className="num">{euro(c.amount).replace(',00', '')}</b>
            </Link>
          ))}
        </section>
      )}

      {soon.map((u) => (
        <Link key={u.r.id} to="/fisse" className="notice">
          <b>{u.r.name}</b> si rinnova {u.days === 0 ? 'oggi' : u.days === 1 ? 'domani' : `tra ${u.days} giorni`}: {euro(u.r.amount)}
        </Link>
      ))}

      <section className="block" aria-label="Oggi">
        <div className="block-head">
          <h2>Oggi</h2>
          {todayOut > 0 && <span className="num">−{euro(todayOut)}</span>}
        </div>
        {todays.length === 0 ? (
          <p className="empty">Niente spese oggi. Tocca il + rosso quando paghi qualcosa.</p>
        ) : (
          <div className="list">
            {todays.map((x) => (
              <TxRow key={x.id} t={x} onClick={() => nav(`/movimento/${x.id}`)} />
            ))}
          </div>
        )}
      </section>

      {txs.length > todays.length && (
        <section className="block" aria-label="Ultimi movimenti">
          <div className="block-head">
            <h2>Prima</h2>
            <Link to="/mese">Tutto il mese</Link>
          </div>
          <div className="list">
            {txs
              .filter((x) => x.date !== t)
              .slice(0, 5)
              .map((x) => (
                <TxRow key={x.id} t={x} onClick={() => nav(`/movimento/${x.id}`)} />
              ))}
          </div>
        </section>
      )}
    </div>
  )
}

/** Prima apertura: quanto hai adesso */
function Welcome() {
  const [v, setV] = useState('')
  return (
    <div className="page welcome">
      <div className="pig" aria-hidden="true">
        <i className="coin" />
      </div>
      <h1>Ciao! Partiamo dal tuo saldo</h1>
      <p>Quanti soldi hai adesso su Revolut? Lo trovi aprendo l'app di Revolut. Da qui in poi conto io.</p>
      <div className="amount-card">
        <span className="big num">{v || '0'} €</span>
      </div>
      <Keypad onKey={(k) => setV((s) => pressKey(s, k))} />
      <button className="btn-main" onClick={() => setStart(toCents(v))}>
        Inizia
      </button>
    </div>
  )
}
