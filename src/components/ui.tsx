import { createPortal } from 'react-dom'
import { Plus, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { catOf, signed, type Tx } from '../lib/money'

/** Barra in basso con il "+" rosso */
export function Nav() {
  const items = [
    { to: '/', label: 'Oggi', end: true },
    { to: '/mese', label: 'Mese' },
    { to: '/viaggi', label: 'Viaggi' },
    { to: '/fisse', label: 'Fisse' },
  ]
  return (
    <div className="nav-wrap">
      <nav className="nav" aria-label="Navigazione">
        {items.map((i) => (
          <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => (isActive ? 'on' : '')}>
            {i.label}
          </NavLink>
        ))}
      </nav>
      <Link to="/aggiungi" className="fab" aria-label="Segna una spesa">
        <Plus />
      </Link>
    </div>
  )
}

/** Tastierino numerico grande */
export function Keypad({ onKey, pin }: { onKey: (k: string) => void; pin?: boolean }) {
  // per il PIN niente virgola: al suo posto un tasto vuoto
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', pin ? '' : ',', '0', '⌫']
  return (
    <div className="keypad">
      {keys.map((k) =>
        k === '' ? (
          <span key="vuoto" />
        ) : (
        <button key={k} type="button" className="key" onClick={() => onKey(k)} aria-label={k === '⌫' ? 'Cancella' : k === ',' ? 'Virgola' : k}>
          {k}
        </button>
        ),
      )}
    </div>
  )
}

/** Un movimento in elenco */
export function TxRow({ t, onClick }: { t: Tx; onClick?: () => void }) {
  const c = catOf(t.cat)
  return (
    <button className="tx-row" onClick={onClick}>
      <span className="tx-badge" style={{ background: c.color }} aria-hidden="true">
        {c.name[0]}
      </span>
      <span className="tx-main">
        <b>{t.note || c.name}</b>
        <small>
          {c.name}
          {t.recId ? ' · fissa' : ''}
        </small>
      </span>
      <b className={`tx-amount ${t.kind}`}>{signed(t.amount, t.kind)}</b>
    </button>
  )
}

/** Finestra dal basso */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    // la pagina sotto resta ferma mentre il foglio è aperto
    const html = document.documentElement
    const prev = html.style.overflow
    html.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', k)
      html.style.overflow = prev
    }
  }, [onClose])
  // si chiude solo se il tocco nasce sullo sfondo: se il foglio cambia altezza a metà tocco
  // (per esempio si apre la tastiera) il "clic" può cadere sullo sfondo senza volerlo
  const downOnBg = useRef(false)
  // il foglio va direttamente nel body: così resta sempre attaccato al fondo dello schermo
  return createPortal(
    <div
      className="sheet-bg"
      onPointerDown={(e) => (downOnBg.current = e.target === e.currentTarget)}
      onClick={(e) => {
        if (e.target === e.currentTarget && downOnBg.current) onClose()
        downOnBg.current = false
      }}
    >
      <div className="sheet" role="dialog" aria-label={title}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Chiudi">
            <X />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

// ---------- avvisi brevi in basso ----------
let push: ((m: string) => void) | undefined
export const toast = (m: string) => push?.(m)
export function Toasts() {
  const [msg, setMsg] = useState<string>()
  useEffect(() => {
    push = (m) => setMsg(m)
    return () => {
      push = undefined
    }
  }, [])
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(undefined), 2600)
    return () => clearTimeout(t)
  }, [msg])
  return msg ? (
    <div className="toast" role="status" key={msg}>
      {msg}
    </div>
  ) : null
}
