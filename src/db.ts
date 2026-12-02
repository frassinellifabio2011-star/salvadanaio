// Il database sul telefono (IndexedDB): i dati restano solo qui.
import Dexie, { type EntityTable } from 'dexie'
import type { Recurring, Tx, TripExp } from './lib/money'

export interface Trip {
  id: string
  name: string
  from?: string // AAAA-MM-GG
  to?: string
  people: string[] // il primo sei tu ("Tu")
  createdAt: number
  myShareTxId?: string // la tua parte già messa tra le spese
}

export interface Meta {
  key: string
  value: unknown
}

class SalvadanaioDB extends Dexie {
  txs!: EntityTable<Tx, 'id'>
  recurring!: EntityTable<Recurring, 'id'>
  trips!: EntityTable<Trip, 'id'>
  tripExps!: EntityTable<TripExp, 'id'>
  meta!: EntityTable<Meta, 'key'>
  constructor() {
    super('salvadanaio')
    this.version(1).stores({
      txs: 'id, date, kind, cat, recId',
      recurring: 'id',
      trips: 'id, createdAt',
      tripExps: 'id, tripId, date',
      meta: 'key',
    })
  }
}

export const db = new SalvadanaioDB()

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined
}
export async function setMeta(key: string, value: unknown) {
  await db.meta.put({ key, value })
}

// i dati non vanno cancellati dal browser quando lo spazio scarseggia
navigator.storage?.persist?.().catch(() => {})
