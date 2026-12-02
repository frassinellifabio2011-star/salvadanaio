import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, Download, Fingerprint, Lock, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getMeta } from '../db'
import { Keypad, Sheet, toast } from '../components/ui'
import { exportBackup, importBackup } from '../lib/backup'
import { disableFingerprint, enableFingerprint, fingerprintEnabled, fingerprintSupported, lockEnabled, removeLock, setPin } from '../lib/lock'
import { euro, pressKey, toCents } from '../lib/money'
import { setStart, useStart } from '../lib/store'

export function Settings() {
  const start = useStart()
  const lastBackup = useLiveQuery(() => getMeta<number>('lastBackup'), [])
  const [, refresh] = useState(0)
  const [pinForm, setPinForm] = useState(false)
  const [startForm, setStartForm] = useState(false)
  const [fpOk, setFpOk] = useState(false)
  const [name, setName] = useState(localStorage.getItem('myName') ?? '')
  const fileRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    fingerprintSupported().then((v) => setFpOk(!!v))
  }, [])

  return (
    <div className="page">
      <header className="trip-head">
        <Link to="/" className="icon-btn" aria-label="Indietro">
          <ChevronLeft />
        </Link>
        <h1>Impostazioni</h1>
        <span />
      </header>

      <section className="box">
        <h2>Saldo di partenza</h2>
        <p className="muted">Quanto avevi su Revolut quando hai iniziato: {euro(start?.v ?? 0)}. Se il saldo dell'app non corrisponde a quello di Revolut, correggilo qui.</p>
        <button className="btn-outline" onClick={() => setStartForm(true)}>
          Correggi il saldo di partenza
        </button>
      </section>

      <section className="box">
        <h2>Il tuo nome</h2>
        <p className="muted">Serve solo nel conto dei viaggi che mandi agli amici.</p>
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => localStorage.setItem('myName', name.trim())}
          placeholder="es. Fabio"
          aria-label="Il tuo nome"
        />
      </section>

      <section className="box">
        <h2>
          <Lock /> Blocco
        </h2>
        <p className="muted">{lockEnabled() ? 'All’apertura serve il PIN' + (fingerprintEnabled() ? ' o l’impronta.' : '.') : 'L’app si apre senza chiedere niente.'}</p>
        <div className="row gap wrap">
          <button className="btn-outline" onClick={() => setPinForm(true)}>
            {lockEnabled() ? 'Cambia PIN' : 'Imposta un PIN'}
          </button>
          {lockEnabled() && fpOk && (
            <button
              className="btn-outline"
              onClick={async () => {
                try {
                  if (fingerprintEnabled()) disableFingerprint()
                  else await enableFingerprint()
                  refresh((x) => x + 1)
                  toast(fingerprintEnabled() ? 'Impronta attivata' : 'Impronta disattivata')
                } catch {
                  toast('Impronta non attivata')
                }
              }}
            >
              <Fingerprint /> {fingerprintEnabled() ? 'Togli l’impronta' : 'Usa anche l’impronta'}
            </button>
          )}
          {lockEnabled() && (
            <button
              className="btn-outline"
              onClick={() => {
                if (!confirm('Togliere il blocco?')) return
                removeLock()
                refresh((x) => x + 1)
              }}
            >
              Togli il blocco
            </button>
          )}
        </div>
      </section>

      <section className="box">
        <h2>Copia di sicurezza</h2>
        <p className="muted">
          I dati stanno solo su questo telefono. Ogni tanto salva una copia su Google Drive o mandatela per email.
          {lastBackup ? ` Ultima copia: ${new Date(lastBackup).toLocaleDateString('it-IT')}.` : ' Non hai ancora fatto una copia.'}
        </p>
        <div className="row gap wrap">
          <button className="btn-outline" onClick={() => exportBackup().catch(() => toast('Copia non riuscita'))}>
            <Download /> Salva una copia
          </button>
          <button className="btn-outline" onClick={() => fileRef.current?.click()}>
            <Upload /> Ripristina
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f || !confirm('Sostituire tutti i dati con quelli della copia?')) return
              try {
                const n = await importBackup(f)
                toast(`Ripristinati ${n} movimenti`)
              } catch (err) {
                toast((err as Error).message)
              }
            }}
          />
        </div>
      </section>

      {pinForm && (
        <PinForm
          onClose={() => {
            setPinForm(false)
            refresh((x) => x + 1)
          }}
        />
      )}
      {startForm && <StartForm initial={start?.v ?? 0} onClose={() => setStartForm(false)} />}
    </div>
  )
}

function PinForm({ onClose }: { onClose: () => void }) {
  const [first, setFirst] = useState<string>()
  const [pin, setPinV] = useState('')
  const press = async (k: string) => {
    if (k === ',') return
    const next = k === '⌫' ? pin.slice(0, -1) : (pin + k).slice(0, 4)
    setPinV(next)
    if (next.length < 4) return
    if (!first) {
      setFirst(next)
      setPinV('')
    } else if (first === next) {
      await setPin(next)
      toast('PIN impostato')
      onClose()
    } else {
      toast('I due PIN non sono uguali: riprova')
      setFirst(undefined)
      setPinV('')
    }
  }
  return (
    <Sheet title={first ? 'Riscrivi il PIN' : 'Scegli un PIN di 4 cifre'} onClose={onClose}>
      <div className="pin-dots" aria-label={`${pin.length} cifre su 4`}>
        {[0, 1, 2, 3].map((i) => (
          <i key={i} className={i < pin.length ? 'on' : ''} />
        ))}
      </div>
      <Keypad onKey={press} pin />
    </Sheet>
  )
}

function StartForm({ initial, onClose }: { initial: number; onClose: () => void }) {
  const [v, setV] = useState((initial / 100).toFixed(2).replace('.', ','))
  return (
    <Sheet title="Saldo di partenza" onClose={onClose}>
      <div className="amount-mini big-mini num">{v || '0'} €</div>
      <Keypad onKey={(k) => setV((s) => pressKey(s, k))} />
      <button
        className="btn-main"
        onClick={async () => {
          await setStart(toCents(v))
          toast('Saldo corretto')
          onClose()
        }}
      >
        Salva
      </button>
    </Sheet>
  )
}
