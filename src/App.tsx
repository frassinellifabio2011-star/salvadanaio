import { useEffect } from 'react'
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom'
import { Nav, Toasts } from './components/ui'
import { useLocked } from './lib/lock'
import { applyRecurring } from './lib/store'
import { Add } from './pages/Add'
import { Fixed } from './pages/Fixed'
import { Home } from './pages/Home'
import { Lock } from './pages/Lock'
import { Month } from './pages/Month'
import { Search } from './pages/Search'
import { Settings } from './pages/Settings'
import { Trip, Trips } from './pages/Trips'

function Shell() {
  const loc = useLocation()
  // spese fisse arrivate a scadenza: all'apertura e quando si torna nell'app
  useEffect(() => {
    void applyRecurring()
    const on = () => document.visibilityState === 'visible' && void applyRecurring()
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])
  const full = /^\/(aggiungi|movimento)/.test(loc.pathname)
  return (
    <div className="app">
      <main key={loc.pathname} className="route">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/aggiungi" element={<Add />} />
          <Route path="/movimento/:id" element={<Add />} />
          <Route path="/mese" element={<Month />} />
          <Route path="/fisse" element={<Fixed />} />
          <Route path="/viaggi" element={<Trips />} />
          <Route path="/viaggi/:id" element={<Trip />} />
          <Route path="/impostazioni" element={<Settings />} />
          <Route path="/cerca" element={<Search />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      {!full && <Nav />}
      <Toasts />
    </div>
  )
}

export default function App() {
  const locked = useLocked()
  if (locked) return <Lock />
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  )
}
