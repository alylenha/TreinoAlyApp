// O cronômetro circular da série que vem agora: o centro começa e termina a série, o anel gira para
// mudar a carga ou as repetições, e no descanso ele mostra quanto falta.
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { defaultIncrement } from '../lib/exercises.ts'
import { isWarmupRow } from '../lib/workout-model.ts'
import { ajustar, dentes, giro, passoDe, relogio, valorDaSerie } from './dados.ts'
import { Tatil, tique } from './tato.jsx'

const RISCOS = 60
const GUARDADO = 'treino_serie_correndo'
const num = v => String(Math.round((v || 0) * 100) / 100).replace('.', ',')

// A série que está correndo sobrevive a trocar de app ou a reabrir: guarda só a hora em que começou.
const ler = () => { try { return JSON.parse(localStorage.getItem(GUARDADO)) } catch { return null } }
const guardar = v => { try { if (v) localStorage.setItem(GUARDADO, JSON.stringify(v)); else localStorage.removeItem(GUARDADO) } catch { /* sem espaço: só não sobrevive a reabrir */ } }

function useAgora(ligado) {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    if (!ligado) return
    const t = () => setAgora(Date.now())
    t()
    const iv = setInterval(t, 250)
    document.addEventListener('visibilitychange', t)
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', t) }
  }, [ligado])
  return agora
}

export default function Mostrador({ e, i, idx, numero, total, colunas, porLado, onMudar, onMarcar, onCronometrar }) {
  const S = useStore(s => s.S)
  const timer = useUI(u => u.timer)
  const trabalho = useUI(u => u.work)
  const s = e.sets[i]
  const porTempo = colunas.some(c => c[0] === 'sec')
  const chave = `${S.active.start}|${idx}|${e.id}|${i}`
  const [corrida, setCorrida] = useState(ler)
  const inicio = corrida?.chave === chave ? corrida.t : 0
  const correr = t => { const v = t ? { chave, t } : null; guardar(v); setCorrida(v) }

  const [campo, setCampo] = useState(colunas[0][0])
  const coluna = colunas.find(c => c[0] === campo) || colunas[0]
  const passo = passoDe(coluna[0], Number(e.target?.inc) || defaultIncrement(e.id, S.unit))
  const mudar = n => {
    const atual = valorDaSerie(useStore.getState().S.active.entries[idx].sets[i], coluna[0])
    const novo = ajustar(atual, n, passo, coluna[0])
    if (novo === (atual || 0)) return false
    onMudar(i, coluna[0], novo)
    return true
  }

  /* o anel */
  const pega = useRef(null)
  const [angulo, setAngulo] = useState(0)
  const [girando, setGirando] = useState(false)
  const anguloDe = ev => {
    const r = ev.currentTarget.getBoundingClientRect()
    return Math.atan2(ev.clientY - r.top - r.height / 2, ev.clientX - r.left - r.width / 2) * 180 / Math.PI
  }
  const pegar = ev => {
    if (pega.current || ev.button > 0) return
    ev.currentTarget.setPointerCapture?.(ev.pointerId)
    pega.current = { id: ev.pointerId, a: anguloDe(ev), soma: 0, dados: 0 }
    setGirando(true)
  }
  const girar = ev => {
    const p = pega.current
    if (!p || p.id !== ev.pointerId) return
    const a = anguloDe(ev), d = giro(p.a, a)
    p.a = a; p.soma += d
    setAngulo(x => x + d)
    const n = dentes(p.soma)
    if (n === p.dados) return
    if (mudar(n - p.dados)) tique()
    p.dados = n
  }
  const soltar = ev => { if (pega.current?.id === ev.pointerId) { pega.current = null; setGirando(false) } }

  /* o relógio */
  const segurando = trabalho && trabalho.owner?.idx === idx && trabalho.owner?.i === i ? trabalho : null
  const descanso = !segurando && !inicio ? timer : null
  const agora = useAgora(!!inicio || !!descanso?.ready)
  const corrido = inicio ? Math.max(0, Math.floor((agora - inicio) / 1000)) : 0
  let hora = porTempo ? relogio(valorDaSerie(s, 'sec') || 0) : '0:00', dica = 'Toque para começar', parte = 0, fase = 'pronta'
  if (segurando) { hora = relogio(Math.abs(segurando.left)); dica = 'Toque ao terminar'; parte = segurando.left / segurando.total; fase = 'serie' }
  else if (inicio) { hora = relogio(corrido); dica = 'Toque ao terminar'; parte = (corrido % 60) / 60; fase = 'serie' }
  else if (descanso?.ready) { hora = '+' + relogio(Math.max(0, Math.floor((agora - descanso.endsAt) / 1000))); dica = 'Descanso acabou'; parte = 1; fase = 'acabou' }
  else if (descanso) { hora = relogio(descanso.left); dica = 'Descanso'; parte = descanso.left / descanso.total; fase = 'descanso' }

  const tocar = () => {
    if (segurando) { useUI.getState().finishWorkEarly(); return }
    if (inicio) { correr(0); onMarcar(i); return }
    if (porTempo) { onCronometrar(i); return }
    useUI.getState().stopRest()
    correr(Date.now())
  }
  const cancelar = () => { if (segurando) useUI.getState().stopWork(); else correr(0) }

  // Enquanto o mostrador está na tela ele é o cronômetro; rolou para fora, volta a barra de baixo.
  const caixa = useRef(null)
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([x]) => document.body.classList.toggle('pp-com-mostrador', x.isIntersecting), { threshold: 0.6 })
    io.observe(caixa.current)
    return () => { io.disconnect(); document.body.classList.remove('pp-com-mostrador') }
  }, [])

  const acesos = Math.round(Math.max(0, Math.min(1, parte)) * RISCOS)
  const lado = s.side === 'L' ? ', lado esquerdo' : s.side === 'R' ? ', lado direito' : ''
  const titulo = (isWarmupRow(s) ? 'Aquecimento' : `Série ${numero} de ${total}`) + lado
  const unidade = c => c === 'w' ? S.unit : { r: porLado ? 'por lado' : 'reps', sec: 's', min: 'min', speed: 'km/h', m: 'm' }[c]
  return <div className="pp-mostrador" data-fase={fase} ref={caixa}>
    <div className="pp-anel" data-girando={girando ? '' : undefined} onPointerDown={pegar} onPointerMove={girar} onPointerUp={soltar} onPointerCancel={soltar}>
      <svg viewBox="0 0 260 260" aria-hidden="true">
        {Array.from({ length: RISCOS }, (_, k) => <line key={k} className={k < acesos ? 'on' : undefined}
          x1="130" y1="4" x2="130" y2="16" transform={`rotate(${k * 360 / RISCOS} 130 130)`} />)}
        <circle className="trilho" cx="130" cy="130" r="98" />
        <g transform={`rotate(${angulo} 130 130)`}>
          {Array.from({ length: 24 }, (_, k) => <line key={k} className="dente" x1="130" y1="27" x2="130" y2="37" transform={`rotate(${k * 15} 130 130)`} />)}
          <circle className="pega" cx="130" cy="32" r="11" />
        </g>
      </svg>
      <span className="pp-centro" onPointerDown={ev => ev.stopPropagation()}>
        <Tatil className="pp-disco" onToque={tocar}
          rotulo={`${titulo}. ${fase === 'serie' ? 'Terminar a série' : 'Começar a série'}`}>
          <small>{girando ? (coluna[0] === 'w' ? 'Peso' : coluna[1]) : titulo}</small>
          <b>{girando ? num(valorDaSerie(s, coluna[0])) : hora}</b>
          <small>{girando ? unidade(coluna[0]) : dica}</small>
        </Tatil>
      </span>
    </div>
    <div className="pp-ajuste" role="group" aria-label="Ajustar a série">
      <Tatil className="pp-mm" rotulo={`Menos ${num(passo)} ${unidade(coluna[0])}`} onToque={() => mudar(-1)}>−</Tatil>
      {colunas.map(c => <Tatil key={c[0]} className={'pp-campo' + (c[0] === coluna[0] ? ' on' : '')} pressionado={c[0] === coluna[0]}
        rotulo={`${num(valorDaSerie(s, c[0]))} ${unidade(c[0])}, ajustar`} onToque={() => setCampo(c[0])}>
        <b>{num(valorDaSerie(s, c[0]))}</b> {unidade(c[0])}</Tatil>)}
      <Tatil className="pp-mm" rotulo={`Mais ${num(passo)} ${unidade(coluna[0])}`} onToque={() => mudar(1)}>+</Tatil>
    </div>
    <div className="pp-extra">
      {fase === 'serie' ? <button onClick={cancelar}>Cancelar a contagem</button>
        : descanso ? <><button onClick={() => useUI.getState().addRest(15)}>+15 s</button><button onClick={() => useUI.getState().skipRest()}>{descanso.ready ? 'Fechar' : 'Pular descanso'}</button></>
          : <span>Gire o anel para mudar {coluna[0] === 'w' ? 'o peso' : coluna[1].toLowerCase()}</span>}
    </div>
  </div>
}
