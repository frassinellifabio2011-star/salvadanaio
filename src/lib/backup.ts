// Copia di tutti i dati in un file (da salvare su Drive, sul PC o mandarsi per email) e ripristino.
import { db, setMeta } from '../db'

interface BackupFile {
  app: 'salvadanaio'
  v: 1
  at: string
  txs: unknown[]
  recurring: unknown[]
  trips: unknown[]
  tripExps: unknown[]
  meta: unknown[]
}

export async function exportBackup() {
  const data: BackupFile = {
    app: 'salvadanaio',
    v: 1,
    at: new Date().toISOString(),
    txs: await db.txs.toArray(),
    recurring: await db.recurring.toArray(),
    trips: await db.trips.toArray(),
    tripExps: await db.tripExps.toArray(),
    meta: await db.meta.toArray(),
  }
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const name = `salvadanaio-${new Date().toLocaleDateString('sv-SE')}.json`
  const file = new File([blob], name, { type: 'application/json' })
  await setMeta('lastBackup', Date.now())
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Backup Salvadanaio' })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

/** Sostituisce tutti i dati con quelli del file */
export async function importBackup(file: File) {
  const d = JSON.parse(await file.text()) as BackupFile
  if (d.app !== 'salvadanaio') throw new Error('Questo file non è un backup di Salvadanaio')
  await db.transaction('rw', [db.txs, db.recurring, db.trips, db.tripExps, db.meta], async () => {
    await Promise.all([db.txs.clear(), db.recurring.clear(), db.trips.clear(), db.tripExps.clear(), db.meta.clear()])
    await db.txs.bulkPut(d.txs as never[])
    await db.recurring.bulkPut(d.recurring as never[])
    await db.trips.bulkPut(d.trips as never[])
    await db.tripExps.bulkPut(d.tripExps as never[])
    await db.meta.bulkPut(d.meta as never[])
  })
  return (d.txs ?? []).length
}
