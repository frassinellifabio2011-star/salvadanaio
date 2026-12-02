// Blocco all'apertura: PIN di 4 cifre e, se il telefono lo permette, l'impronta (o il viso).
// Serve a non far vedere i tuoi soldi a chi prende il telefono: i dati restano comunque sul dispositivo.
import { useSyncExternalStore } from 'react'

const PIN = 'lockPin' // impronta del PIN (mai il PIN in chiaro)
const SALT = 'lockSalt'
const CRED = 'lockCred' // id della chiave dell'impronta
const AWAY = 60_000 // dopo 1 minuto fuori dall'app, si richiude

async function hash(pin: string, salt: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export const lockEnabled = () => !!localStorage.getItem(PIN)
export const fingerprintEnabled = () => !!localStorage.getItem(CRED)

export async function setPin(pin: string) {
  const salt = crypto.randomUUID()
  localStorage.setItem(SALT, salt)
  localStorage.setItem(PIN, await hash(pin, salt))
  unlocked = true
  emit()
}
export async function checkPin(pin: string) {
  const ok = (await hash(pin, localStorage.getItem(SALT) ?? '')) === localStorage.getItem(PIN)
  if (ok) unlock()
  return ok
}
export function removeLock() {
  localStorage.removeItem(PIN)
  localStorage.removeItem(SALT)
  localStorage.removeItem(CRED)
  unlocked = true
  emit()
}

// ---------- impronta (WebAuthn: la verifica la fa il telefono) ----------
export const fingerprintSupported = async () =>
  !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.().catch(() => false))

const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf)))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

export async function enableFingerprint() {
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'Salvadanaio' },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'salvadanaio', displayName: 'Salvadanaio' },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null
  if (!cred) throw new Error('Impronta non registrata')
  localStorage.setItem(CRED, b64(cred.rawId))
}
export function disableFingerprint() {
  localStorage.removeItem(CRED)
}
export async function unlockWithFingerprint() {
  const id = localStorage.getItem(CRED)
  if (!id) return false
  try {
    const ok = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: 'public-key', id: unb64(id) }],
        userVerification: 'required',
        timeout: 60_000,
      },
    })
    if (ok) unlock()
    return !!ok
  } catch {
    return false
  }
}

// ---------- stato: aperto o chiuso ----------
let unlocked = !lockEnabled() || sessionStorage.getItem('unlocked') === '1'
let hiddenAt = 0
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
function unlock() {
  unlocked = true
  sessionStorage.setItem('unlocked', '1')
  emit()
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') hiddenAt = Date.now()
  else if (lockEnabled() && hiddenAt && Date.now() - hiddenAt > AWAY) {
    unlocked = false
    sessionStorage.removeItem('unlocked')
    emit()
  }
})
export function useLocked() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => lockEnabled() && !unlocked,
  )
}
