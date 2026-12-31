// O app da versão pessoal (VITE_PERSONAL=1): três telas, o treino em andamento e os ajustes.
// Substitui App.jsx no build pessoal (vite.config.js). As telas completas do openGym continuam em
// ../views: para trazer uma de volta, basta importá-la e acrescentar a rota aqui.
import { useEffect, useLayoutEffect } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { bindUI } from '../components/ui.jsx'
import { setLang, useLang } from '../lib/i18n.js'
import { setNav } from '../lib/nav.js'
import { hideBoot } from '../lib/boot.js'
import { applyAccent } from '../lib/accent.js'
import { PERSONAL_BG } from '../lib/personal.ts'
import { setWeightDecimals } from '../lib/format.ts'
import { applyProfileSteps } from '../lib/weight-step.js'
import { setPlayOnSilent, setVibrate } from '../lib/sound.js'
import { useWakeLock, wantsWakeLock } from '../lib/wakelock.js'
import { useQuiet } from '../lib/wakelock-quiet.js'
import { installViewportGuard } from '../lib/viewport-guard.js'
import { installEdgeSwipeBack } from '../lib/edge-swipe-back.js'
import ErrorBoundary from '../components/ErrorBoundary.jsx'
import Modals from '../components/Modals.jsx'
import Toast from '../components/Toast.jsx'
import RestTimer from '../components/RestTimer.jsx'
import TimerFlash from '../components/TimerFlash.jsx'
import Icon from '../components/Icon.jsx'
import Hoje from './Hoje.jsx'
import Plano from './Plano.jsx'
import Ficha from './Ficha.jsx'
import Evolucao from './Evolucao.jsx'
import Meta, { PlanoDaMeta } from './Meta.jsx'
import Ajustar from './Ajustar.jsx'
import Treino from './Treino.jsx'
import Ajustes from './Ajustes.jsx'
import { receberVolta, terminarVolta } from './google.js'
import { nomeEx } from './comum.jsx'
import './pessoal.css'

bindUI(useUI)
receberVolta()   // antes do HashRouter, que leria a resposta do Google como uma rota
const LARANJA = '#ff6b00'

function aplicarTema(theme) {
  const de = document.documentElement
  const escuro = theme === 'dark' || (theme !== 'light' && window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  de.dataset.theme = escuro ? 'dark' : 'light'
  applyAccent(de, LARANJA, de.dataset.theme)
  de.style.setProperty('--hot', LARANJA)
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.content = PERSONAL_BG[de.dataset.theme]
}

const ABAS = [['/home', 'house', 'Hoje'], ['/plan', 'calendar', 'Plano'], ['/evolucao', 'chartLine', 'Evolução']]

function Abas() {
  const nav = useNavigate()
  const { pathname } = useLocation()
  return <nav id="tabbar">
    {ABAS.map(([path, icon, nome]) => {
      const on = pathname.startsWith(path) || (path === '/home' && pathname === '/settings')
      return <button key={path} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}
        onClick={() => (pathname === path ? window.scrollTo({ top: 0, behavior: 'smooth' }) : nav(path, { replace: true }))}>
        <span className="tab-ic"><Icon name={icon} /></span><span>{nome}</span></button>
    })}
  </nav>
}

function Tela() {
  const nav = useNavigate()
  const loc = useLocation()
  const S = useStore(s => s.S)
  const ready = useStore(s => s.ready)
  useLang()
  useEffect(() => { setNav(nav) }, [nav])
  useEffect(() => { setLang('pt-BR', false, false) }, [])
  useEffect(() => { document.documentElement.lang = 'pt-BR' }, [])
  useEffect(() => { setPlayOnSilent(!!S.soundOnSilent) }, [S.soundOnSilent])
  useEffect(() => { setVibrate(S.vibrate !== false) }, [S.vibrate])
  useEffect(() => {
    aplicarTema(S.theme)
    if (S.theme === 'light' || S.theme === 'dark') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = () => aplicarTema(S.theme)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [S.theme])
  applyProfileSteps(S)
  useEffect(() => { setWeightDecimals(2) }, [])
  useEffect(() => installViewportGuard(), [])
  useEffect(() => { if (ready) { hideBoot(); terminarVolta(nomeEx) } }, [ready])
  // A edição de um treino antigo, aberta na versão completa, não tem tela aqui. O treino salvo não muda.
  useEffect(() => {
    if (ready && useStore.getState().S.active?.editingWorkoutId) useStore.getState().update(s => { s.active = null })
  }, [ready])

  // O app avisa pelo toque e pela tela: o som vem desligado, uma vez só, e volta em Ajustes.
  useEffect(() => {
    if (ready && !useStore.getState().S.semSomDeInicio) useStore.getState().update(s => { s.sound = false; s.semSomDeInicio = true })
  }, [ready, S.semSomDeInicio])

  const contando = useUI(u => !!(u.timer && !u.timer.ready && !u.timer.paused) || !!u.work)
  const parado = useQuiet(S.active, contando)
  useWakeLock(wantsWakeLock(S) && !parado)

  const treinando = loc.pathname === '/workout' && !!S.active
  useEffect(() => {
    document.body.classList.toggle('no-tabbar', treinando)
    return () => document.body.classList.remove('no-tabbar')
  }, [treinando])
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  if (!ready) return <div id="app" />

  return <>
    <div id="app">
      <div className="page vfade" key={loc.pathname}><div className="page-in"><ErrorBoundary>
        <Routes>
          <Route path="/home" element={<Hoje />} />
          <Route path="/plan" element={<Plano />} />
          <Route path="/plan/r/:id" element={<Ficha />} />
          <Route path="/evolucao" element={<Evolucao />} />
          <Route path="/evolucao/medidas" element={<Ajustar />} />
          <Route path="/evolucao/meta" element={<Meta />} />
          <Route path="/evolucao/plano" element={<PlanoDaMeta />} />
          <Route path="/workout" element={S.active ? <Treino /> : <Navigate to="/home" replace />} />
          <Route path="/settings" element={<Ajustes />} />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
      </ErrorBoundary></div></div>
    </div>
    {!treinando && <Abas />}
    <RestTimer />
    <Modals />
    <Toast />
    <TimerFlash />
  </>
}

export default function AppPessoal() {
  const boot = useStore(s => s.boot)
  useEffect(() => { boot() }, [boot])
  useEffect(() => installEdgeSwipeBack(), [])
  return <HashRouter><Tela /></HashRouter>
}
