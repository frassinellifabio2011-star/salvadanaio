import { Fingerprint } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Keypad } from '../components/ui'
import { checkPin, fingerprintEnabled, unlockWithFingerprint } from '../lib/lock'

/** Schermata di sblocco: impronta o PIN */
export function Lock() {
  const [pin, setPin] = useState('')
  const [wrong, setWrong] = useState(0)
  // l'impronta si chiede da sola all'apertura
  useEffect(() => {
    if (fingerprintEnabled()) void unlockWithFingerprint()
  }, [])
  const press = async (k: string) => {
    if (k === ',') return
    const next = k === '⌫' ? pin.slice(0, -1) : (pin + k).slice(0, 4)
    setPin(next)
    if (next.length === 4 && !(await checkPin(next))) {
      setWrong((w) => w + 1)
      navigator.vibrate?.([40, 40, 40])
      setPin('') // si ricomincia subito: i pallini tremano

    }
  }
  return (
    <div className="lock">
      <div className="pig" aria-hidden="true">
        <i className="coin" />
      </div>
      <h1>Salvadanaio</h1>
      {fingerprintEnabled() && (
        <button className="btn-yellow big" onClick={() => void unlockWithFingerprint()}>
          <Fingerprint /> Usa l'impronta
        </button>
      )}
      <div className={`pin-dots light ${wrong ? 'shake' : ''}`} key={wrong} aria-label={`${pin.length} cifre su 4`}>
        {[0, 1, 2, 3].map((i) => (
          <i key={i} className={i < pin.length ? 'on' : ''} />
        ))}
      </div>
      {wrong > 0 && <p className="lock-wrong">PIN sbagliato</p>}
      <div className="lock-keys">
        <Keypad onKey={press} pin />
      </div>
    </div>
  )
}
