import assert from 'node:assert/strict'
import { balance, dueRecurring, monthSummary, pressKey, settleUp, toCents, tripBalances, upcomingRecurring, type Recurring, type Tx } from '../src/lib/money.ts'

let n = 0
const ok = (m: string) => console.log('OK', ++n, m)

// tastierino
{
  let s = ''
  for (const k of ['5', ',', '5', '0', '9']) s = pressKey(s, k)
  assert.equal(s, '5,50')
  assert.equal(toCents(s), 550)
  assert.equal(pressKey('', ','), '0,')
  assert.equal(pressKey('12,3', '⌫'), '12,')
  assert.equal(toCents('0,1') + toCents('0,2'), 30)
  ok('tastierino e centesimi (0,1 + 0,2 fa proprio 0,30)')
}
// saldo e mese
{
  const tx = (id: string, kind: 'in' | 'out', amount: number, cat: string, date: string): Tx => ({ id, kind, amount, cat, date, createdAt: 0 })
  const list = [tx('a', 'in', 4000, 'paghetta', '2026-11-01'), tx('b', 'out', 550, 'carte', '2026-11-03'), tx('c', 'out', 380, 'cibo', '2026-11-03'), tx('d', 'out', 1000, 'carte', '2026-10-20')]
  assert.equal(balance(10000, list), 10000 + 4000 - 550 - 380 - 1000)
  const m = monthSummary(list, '2026-11')
  assert.equal(m.inc, 4000)
  assert.equal(m.out, 930)
  assert.equal(m.cats[0].cat, 'carte')
  ok('saldo e riepilogo del mese')
}
// spese fisse
{
  const r: Recurring = { id: 'nf', name: 'Netflix', kind: 'out', amount: 549, cat: 'abbonamenti', day: 4, start: '2026-10', active: true, createdAt: 0 }
  const due = dueRecurring([r], new Set(), '2026-12-05')
  assert.deepEqual(due.map((t) => t.date), ['2026-10-04', '2026-11-04', '2026-12-04'])
  assert.equal(dueRecurring([r], new Set(due.map((t) => t.id)), '2026-12-05').length, 0)
  assert.equal(dueRecurring([{ ...r, skipped: ['2026-11'] }], new Set(), '2026-12-03').length, 1)
  assert.equal(upcomingRecurring([r], '2026-12-01')[0].days, 3)
  ok('spese fisse: segnate una volta sola, quelle tolte non tornano, promemoria a 3 giorni')
}
// viaggio
{
  const people = ['Tu', 'Luca', 'Giulia', 'Marta']
  const exps = [
    { id: '1', tripId: 't', label: 'Treno', amount: 16800, paidBy: 'Tu', split: [], date: '', createdAt: 0 },
    { id: '2', tripId: 't', label: 'Pizza', amount: 7200, paidBy: 'Giulia', split: [], date: '', createdAt: 0 },
    { id: '3', tripId: 't', label: 'Gelati', amount: 1000, paidBy: 'Luca', split: ['Luca', 'Marta', 'Tu'], date: '', createdAt: 0 },
  ]
  const { net, share } = tripBalances(people, exps)
  assert.equal([...net.values()].reduce((a, b) => a + b, 0), 0)
  assert.equal(share.get('Giulia'), 6000)
  const moves = settleUp(net)
  // dopo i passaggi tutti sono a zero
  const after = new Map(net)
  for (const m of moves) {
    after.set(m.from, after.get(m.from)! + m.amount)
    after.set(m.to, after.get(m.to)! - m.amount)
  }
  assert.ok([...after.values()].every((v) => v === 0))
  assert.ok(moves.length <= people.length - 1)
  ok('viaggio: le parti tornano al centesimo e bastano pochi passaggi per pareggiare')
}
console.log('TUTTI I TEST SUPERATI')
