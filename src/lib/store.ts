// Lettura e scrittura dei dati, con gli hook che aggiornano lo schermo da soli.
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getMeta, setMeta, type Trip } from '../db'
import { dueRecurring, today, uid, type Kind, type Recurring, type Tx, type TripExp } from './money'

export const useTxs = () => useLiveQuery(() => db.txs.orderBy('date').reverse().toArray(), []) ?? []
export const useRecurring = () => useLiveQuery(() => db.recurring.toArray(), []) ?? []
export const useTrips = () => useLiveQuery(() => db.trips.orderBy('createdAt').reverse().toArray(), []) ?? []
export const useTrip = (id?: string) => useLiveQuery(() => (id ? db.trips.get(id) : undefined), [id])
export const useTripExps = (id?: string) => useLiveQuery(() => (id ? db.tripExps.where('tripId').equals(id).sortBy('date') : []), [id]) ?? []
/** Saldo iniziale (quanto avevi su Revolut quando hai cominciato): undefined finché non lo scrivi */
export const useStart = () => useLiveQuery(async () => ({ v: await getMeta<number>('startBalance') }), [])

export async function setStart(cents: number) {
  await setMeta('startBalance', cents)
}

export async function saveTx(t: Omit<Tx, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) {
  const rec: Tx = { ...t, id: t.id ?? uid(), createdAt: t.createdAt ?? Date.now() }
  await db.txs.put(rec)
  return rec
}

/** Toglie un movimento; se veniva da una spesa fissa, quel mese non si ricrea */
export async function deleteTx(t: Tx) {
  await db.transaction('rw', db.txs, db.recurring, async () => {
    await db.txs.delete(t.id)
    if (t.recId) {
      const r = await db.recurring.get(t.recId)
      if (r) await db.recurring.update(r.id, { skipped: [...new Set([...(r.skipped ?? []), t.date.slice(0, 7)])] })
    }
  })
}

export async function saveRecurring(r: Omit<Recurring, 'id' | 'createdAt' | 'active'> & { id?: string; active?: boolean }) {
  const old = r.id ? await db.recurring.get(r.id) : undefined
  const rec: Recurring = { skipped: old?.skipped, ...r, id: r.id ?? uid(), active: r.active ?? true, createdAt: old?.createdAt ?? Date.now() }
  await db.recurring.put(rec)
  await applyRecurring()
  return rec
}
export async function deleteRecurring(id: string) {
  await db.recurring.delete(id)
}

/** All'apertura: segna le spese fisse arrivate a scadenza */
export async function applyRecurring() {
  const rec = await db.recurring.toArray()
  const ids = new Set((await db.txs.where('recId').anyOf(rec.map((r) => r.id)).primaryKeys()) as string[])
  const due = dueRecurring(rec, ids, today())
  if (due.length) await db.txs.bulkPut(due)
  return due.length
}

// ---------- viaggi ----------
export async function saveTrip(t: Omit<Trip, 'id' | 'createdAt'> & { id?: string }) {
  const old = t.id ? await db.trips.get(t.id) : undefined
  const rec: Trip = { ...old, ...t, id: t.id ?? uid(), createdAt: old?.createdAt ?? Date.now() }
  await db.trips.put(rec)
  return rec
}
export async function deleteTrip(id: string) {
  await db.transaction('rw', db.trips, db.tripExps, async () => {
    await db.tripExps.where('tripId').equals(id).delete()
    await db.trips.delete(id)
  })
}
export async function saveTripExp(e: Omit<TripExp, 'id' | 'createdAt'> & { id?: string }) {
  const rec: TripExp = { ...e, id: e.id ?? uid(), createdAt: Date.now() }
  await db.tripExps.put(rec)
  return rec
}
export async function deleteTripExp(id: string) {
  await db.tripExps.delete(id)
}

/** La tua parte del viaggio diventa una spesa (categoria Viaggi); rifarlo la aggiorna */
export async function addMyShare(trip: Trip, cents: number) {
  const tx = await saveTx({
    id: trip.myShareTxId,
    kind: 'out' as Kind,
    amount: cents,
    cat: 'viaggi',
    note: `${trip.name} (la mia parte)`,
    date: trip.to && trip.to < today() ? trip.to : today(),
  })
  await db.trips.update(trip.id, { myShareTxId: tx.id })
}
