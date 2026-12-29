// A semana em colunas, uma por dia. Uma ficha muda de dia de dois jeitos: segurar e arrastar, ou tocar e escolher o dia.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '../store/useStore.js'
import { closeThenNav } from '../lib/nav.js'
import Icon from '../components/Icon.jsx'
import { Button } from '../components/ui.jsx'
import { moverNaSemana, partesDoNome } from './dados.ts'
import { aulasDo } from './planoDaMeta.ts'
import { abrir, Linha } from './comum.jsx'
import { tique } from './tato.jsx'

export const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
export const idsDoDia = (S, dia) => [].concat(S.week[dia] || []).filter(id => S.routines.some(r => r.id === id))

const SEGURAR = 280   // ms com o dedo parado até a ficha soltar da coluna
const FOLGA = 8       // px que o dedo pode tremer antes disso
const BORDA = 56      // px da borda em que o quadro desliza sozinho

const mover = (id, de, para) => useStore.getState().update(s => { moverNaSemana(s.week, id, de, para) })

function Mover({ r, dia, ordem, close }) {
  const S = useStore(s => s.S)
  return <>
    <h3>{partesDoNome(r.name)[0]}</h3>
    <p className="small muted">Mover para</p>
    <div className="list">{ordem.map(d => {
      const outras = idsDoDia(S, d).filter(id => id !== r.id).map(id => partesDoNome(S.routines.find(x => x.id === id).name)[0])
      return <Linha key={d} titulo={DIAS[d]} sub={outras.join(' + ')} icone={d === dia ? 'check' : null} onClick={() => { mover(r.id, dia, d); close() }} />
    })}</div>
    <div style={{ height: 14 }} />
    <Button variant="primary" onClick={() => closeThenNav(close, '/plan/r/' + r.id)}>Abrir ficha</Button>
    <div style={{ height: 8 }} />
    <Button variant="ghost" onClick={() => { mover(r.id, dia, null); close() }}>Tirar de {DIAS[dia].toLowerCase()}</Button>
  </>
}

export default function Semana({ ordem, onEscolher }) {
  const S = useStore(s => s.S)
  const quadro = useRef(null)
  const fantasma = useRef(null)
  const gesto = useRef(null)
  const arrastou = useRef(false)
  const [arraste, setArraste] = useState(null)   // { id, dia, alvo, largura }
  const hoje = new Date().getDay()

  // Abre com o dia de hoje no meio.
  useLayoutEffect(() => {
    const q = quadro.current, c = q.querySelector('.hoje')
    q.scrollLeft = c.offsetLeft - (q.clientWidth - c.offsetWidth) / 2
  }, [])

  // O Safari só deixa de rolar se o touchmove for recusado, e o React registra esse evento como passivo.
  useEffect(() => {
    const q = quadro.current
    const segurar = e => { if (gesto.current?.solto) e.preventDefault() }
    q.addEventListener('touchmove', segurar, { passive: false })
    return () => { q.removeEventListener('touchmove', segurar); gesto.current?.fim(false) }
  }, [])

  const alvoEm = (x, y) => {
    const q = quadro.current.getBoundingClientRect()
    if (y < q.top - 60 || y > q.bottom + 60) return null
    const c = [...quadro.current.children].find(el => { const r = el.getBoundingClientRect(); return x >= r.left - 4 && x <= r.right + 4 })
    return c ? Number(c.dataset.dia) : null
  }

  const apertar = (e, id, dia) => {
    if (e.button || !e.isPrimary || gesto.current) return
    arrastou.current = false
    const caixa = e.currentTarget.getBoundingClientRect()
    const g = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, alvo: dia, solto: false }
    const dx = caixa.left - e.clientX, dy = caixa.top - e.clientY
    let quadroAnim = 0
    const desenhar = () => {
      if (fantasma.current) fantasma.current.style.transform = `translate(${g.x + dx}px,${g.y + dy}px) rotate(2deg)`
      const alvo = alvoEm(g.x, g.y)
      if (alvo !== g.alvo) { g.alvo = alvo; if (alvo != null) tique(); setArraste(a => a && { ...a, alvo }) }
    }
    const passo = () => {
      const q = quadro.current, r = q.getBoundingClientRect()
      const falta = g.x < r.left + BORDA ? g.x - r.left - BORDA : g.x > r.right - BORDA ? g.x - r.right + BORDA : 0
      if (falta) q.scrollLeft += Math.max(-BORDA, Math.min(BORDA, falta)) / 5
      desenhar()
      quadroAnim = requestAnimationFrame(passo)
    }
    const soltar = () => {
      g.solto = arrastou.current = true
      tique()
      setArraste({ id, dia, alvo: dia, largura: caixa.width })
      quadroAnim = requestAnimationFrame(passo)
    }
    const espera = e.pointerType === 'mouse' ? 0 : setTimeout(soltar, SEGURAR)
    const andar = ev => {
      if (ev.pointerId !== e.pointerId) return
      g.x = ev.clientX; g.y = ev.clientY
      if (g.solto || Math.hypot(g.x - g.x0, g.y - g.y0) < FOLGA) return
      if (e.pointerType === 'mouse') soltar(); else g.fim(false)
    }
    const largar = ev => { if (ev.pointerId === e.pointerId) g.fim(true) }
    const cancelar = ev => { if (ev.pointerId === e.pointerId) g.fim(false) }
    const tecla = ev => { if (ev.key === 'Escape') g.fim(false) }
    g.fim = vale => {
      clearTimeout(espera); cancelAnimationFrame(quadroAnim)
      window.removeEventListener('pointermove', andar)
      window.removeEventListener('pointerup', largar)
      window.removeEventListener('pointercancel', cancelar)
      window.removeEventListener('keydown', tecla)
      gesto.current = null
      if (!g.solto) return
      setArraste(null)
      if (vale && g.alvo != null) mover(id, dia, g.alvo)
    }
    window.addEventListener('pointermove', andar)
    window.addEventListener('pointerup', largar)
    window.addEventListener('pointercancel', cancelar)
    window.addEventListener('keydown', tecla)
    gesto.current = g
  }

  const tocar = (r, dia) => {
    if (arrastou.current) { arrastou.current = false; return }
    abrir(close => <Mover r={r} dia={dia} ordem={ordem} close={close} />)
  }

  const levada = arraste && S.routines.find(r => r.id === arraste.id)
  return <>
    <div ref={quadro} className={'pp-quadro' + (arraste ? ' arrastando' : '')} role="group" aria-label="Semana, uma coluna por dia">
      {ordem.map(dia => {
        const ids = idsDoDia(S, dia)
        return <div key={dia} data-dia={dia} role="group" aria-label={DIAS[dia] + (dia === hoje ? ', hoje' : '')}
          className={'pp-col' + (dia === hoje ? ' hoje' : '') + (arraste?.alvo === dia ? ' alvo' : '')}>
          <div className="pp-col-t">{DIAS[dia]}{dia === hoje && <span>Hoje</span>}</div>
          {aulasDo(S, dia).map(a => <div key={a.tipo} className="pp-aula">{a.nome}</div>)}
          {ids.map(id => {
            const r = S.routines.find(x => x.id === id)
            const [titulo, detalhe] = partesDoNome(r.name)
            return <button type="button" key={id} className={'pp-cartao' + (arraste?.id === id && arraste.dia === dia ? ' saiu' : '')}
              aria-label={`${r.name}. Tocar para mudar o dia`} onPointerDown={e => apertar(e, id, dia)} onContextMenu={e => e.preventDefault()} onClick={() => tocar(r, dia)}>
              <b>{titulo}</b>{detalhe && <small>{detalhe}</small>}
            </button>
          })}
          {!ids.length && <div className="pp-vazio">Sem musculação</div>}
          <button type="button" className="pp-mais" aria-label={'Escolher fichas de ' + DIAS[dia].toLowerCase()} onClick={() => onEscolher(dia)}><Icon name="plus" /></button>
        </div>
      })}
    </div>
    {S.routines.length > 0 && <p className="small muted pp-dica">Segure uma ficha e arraste para outro dia, ou toque nela para escolher o dia.</p>}
    {levada && createPortal(<div ref={fantasma} className="pp-cartao pp-fantasma" style={{ width: arraste.largura }} aria-hidden="true">
      <b>{partesDoNome(levada.name)[0]}</b>{partesDoNome(levada.name)[1] && <small>{partesDoNome(levada.name)[1]}</small>}
    </div>, document.body)}
  </>
}
