// Calcoli sui soldi: funzioni "pure" (niente database), così si possono provare da sole.
// Gli importi sono sempre in CENTESIMI interi: niente errori di arrotondamento (0,1 + 0,2).

export type Kind = 'out' | 'in'

export interface Tx {
  id: string
  kind: Kind
  amount: number // centesimi, sempre positivo
  cat: string
  note?: string
  date: string // AAAA-MM-GG
  createdAt: number
  recId?: string // generata da una spesa fissa
}

export interface Recurring {
  id: string
  name: string
  kind: Kind
  amount: number
  cat: string
  day: number // giorno del mese (1-28)
  start: string // primo mese, AAAA-MM
  skipped?: string[] // mesi tolti a mano (AAAA-MM): non si ricreano
  active: boolean
  createdAt: number
}

export interface TripExp {
  id: string
  tripId: string
  label: string
  amount: number
  paidBy: string
  split: string[] // tra chi si divide
  date: string
  createdAt: number
}

// ---------- categorie ----------
export const CATS: { id: string; name: string; color: string; kind: Kind | 'both' }[] = [
  { id: 'cibo', name: 'Cibo', color: '#ffd166', kind: 'out' },
  { id: 'trasporti', name: 'Trasporti', color: '#a9c8ff', kind: 'out' },
  { id: 'carte', name: 'Carte', color: '#ff9e85', kind: 'out' },
  { id: 'svago', name: 'Svago', color: '#8ee3a8', kind: 'out' },
  { id: 'abbonamenti', name: 'Abbonamenti', color: '#d9c2ff', kind: 'out' },
  { id: 'vestiti', name: 'Vestiti', color: '#ffd6e0', kind: 'out' },
  { id: 'regali', name: 'Regali', color: '#ffe7a8', kind: 'both' },
  { id: 'viaggi', name: 'Viaggi', color: '#b5ead7', kind: 'out' },
  { id: 'paghetta', name: 'Paghetta', color: '#ffd166', kind: 'in' },
  { id: 'lavoro', name: 'Lavoretti', color: '#8ee3a8', kind: 'in' },
  { id: 'vendite', name: 'Vendite', color: '#a9c8ff', kind: 'in' },
  { id: 'altro', name: 'Altro', color: '#e9e1d2', kind: 'both' },
]
export const catOf = (id: string) => CATS.find((c) => c.id === id) ?? CATS[CATS.length - 1]
export const catsFor = (k: Kind) => CATS.filter((c) => c.kind === k || c.kind === 'both')

// ---------- importi ----------
const fmt = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** 550 → "5,50 €" */
export const euro = (cents: number) => `${fmt.format(cents / 100)} €`
/** 550, 'out' → "−5,50 €" */
export const signed = (cents: number, kind: Kind) => `${kind === 'out' ? '−' : '+'}${euro(cents)}`

/** Il tastierino: aggiunge un tasto alla stringa dell'importo ("5,5" + "0" → "5,50") */
export function pressKey(cur: string, key: string): string {
  if (key === '⌫') return cur.slice(0, -1)
  if (key === ',') return cur.includes(',') ? cur : (cur || '0') + ','
  const [int, dec] = cur.split(',')
  if (dec != null && dec.length >= 2) return cur // al massimo due decimali
  if (dec == null && int.length >= 6) return cur // al massimo 999.999 €
  if (cur === '0') return key
  return cur + key
}
/** "5,5" → 550 */
export function toCents(s: string): number {
  if (!s) return 0
  const [int, dec = ''] = s.split(',')
  return Number(int || '0') * 100 + Number((dec + '00').slice(0, 2))
}

// ---------- date ----------
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const today = () => iso(new Date())
export const monthOf = (date: string) => date.slice(0, 7)
export function addMonths(month: string, n: number) {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']
export const monthName = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1]
export const monthLabel = (month: string) => `${monthName(month)} ${month.slice(0, 4)}`

// ---------- riepiloghi ----------
export function balance(start: number, txs: Tx[]) {
  return txs.reduce((a, t) => a + (t.kind === 'in' ? t.amount : -t.amount), start)
}

export function monthSummary(txs: Tx[], month: string) {
  const list = txs.filter((t) => monthOf(t.date) === month)
  const inc = list.filter((t) => t.kind === 'in').reduce((a, t) => a + t.amount, 0)
  const out = list.filter((t) => t.kind === 'out').reduce((a, t) => a + t.amount, 0)
  const byCat = new Map<string, number>()
  for (const t of list) if (t.kind === 'out') byCat.set(t.cat, (byCat.get(t.cat) ?? 0) + t.amount)
  const cats = [...byCat.entries()].map(([cat, amount]) => ({ cat, amount })).sort((a, b) => b.amount - a.amount)
  const biggest = list.filter((t) => t.kind === 'out').sort((a, b) => b.amount - a.amount).slice(0, 3)
  return { list, inc, out, saved: inc - out, cats, biggest }
}

/** Confronto di una categoria con il mese prima: +40 = spesi il 40% in più */
export function catTrend(txs: Tx[], month: string, cat: string) {
  const sum = (m: string) => txs.filter((t) => t.kind === 'out' && t.cat === cat && monthOf(t.date) === m).reduce((a, t) => a + t.amount, 0)
  const now = sum(month)
  const before = sum(addMonths(month, -1))
  return before > 0 ? Math.round(((now - before) / before) * 100) : undefined
}

// ---------- spese fisse ----------
/** Le spese fisse che dovevano già essere segnate (fino a oggi) e non ci sono ancora */
export function dueRecurring(rec: Recurring[], existing: Set<string>, now = today()) {
  const out: Tx[] = []
  const curMonth = monthOf(now)
  for (const r of rec) {
    if (!r.active) continue
    for (let m = r.start; m <= curMonth; m = addMonths(m, 1)) {
      const date = `${m}-${String(r.day).padStart(2, '0')}`
      if (date > now) break
      const id = `rec-${r.id}-${m}`
      if (existing.has(id) || r.skipped?.includes(m)) continue
      out.push({ id, kind: r.kind, amount: r.amount, cat: r.cat, note: r.name, date, createdAt: Date.now(), recId: r.id })
    }
  }
  return out
}

/** Le prossime spese fisse, con quanti giorni mancano */
export function upcomingRecurring(rec: Recurring[], now = today()) {
  const d0 = new Date(now + 'T12:00:00')
  return rec
    .filter((r) => r.active)
    .map((r) => {
      let next = new Date(d0.getFullYear(), d0.getMonth(), r.day, 12)
      if (iso(next) < now) next = new Date(d0.getFullYear(), d0.getMonth() + 1, r.day, 12)
      return { r, date: iso(next), days: Math.round((next.getTime() - d0.getTime()) / 86400000) }
    })
    .sort((a, b) => a.days - b.days)
}
export const monthlyFixed = (rec: Recurring[]) => rec.filter((r) => r.active).reduce((a, r) => a + (r.kind === 'out' ? -r.amount : r.amount), 0)

// ---------- viaggi ----------
/** Quanto ha messo e quanto doveva mettere ciascuno */
export function tripBalances(people: string[], exps: TripExp[]) {
  const net = new Map(people.map((p) => [p, 0]))
  const share = new Map(people.map((p) => [p, 0]))
  for (const e of exps) {
    const who = e.split.length ? e.split : people
    net.set(e.paidBy, (net.get(e.paidBy) ?? 0) + e.amount)
    // divisione in centesimi: i centesimi avanzati vanno ai primi
    const base = Math.floor(e.amount / who.length)
    let rest = e.amount - base * who.length
    for (const p of who) {
      const part = base + (rest > 0 ? 1 : 0)
      if (rest > 0) rest--
      net.set(p, (net.get(p) ?? 0) - part)
      share.set(p, (share.get(p) ?? 0) + part)
    }
  }
  return { net, share }
}

/** Il minimo di passaggi di soldi per pareggiare: chi deve dà a chi ha anticipato */
export function settleUp(net: Map<string, number>) {
  const debt = [...net].filter(([, v]) => v < 0).map(([p, v]) => ({ p, v: -v })).sort((a, b) => b.v - a.v)
  const cred = [...net].filter(([, v]) => v > 0).map(([p, v]) => ({ p, v })).sort((a, b) => b.v - a.v)
  const moves: { from: string; to: string; amount: number }[] = []
  let i = 0,
    j = 0
  while (i < debt.length && j < cred.length) {
    const x = Math.min(debt[i].v, cred[j].v)
    if (x > 0) moves.push({ from: debt[i].p, to: cred[j].p, amount: x })
    debt[i].v -= x
    cred[j].v -= x
    if (debt[i].v === 0) i++
    if (cred[j].v === 0) j++
  }
  return moves
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
