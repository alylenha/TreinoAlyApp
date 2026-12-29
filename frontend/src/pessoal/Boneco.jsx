// O boneco com a forma do corpo: os contornos de sempre, movidos por corpo.ts, sobre uma camada de pele que engrossa com a gordura.
import { useEffect, useMemo, useState } from 'react'
import { INERT, levelsOf, MUSCLES } from '../lib/muscles.ts'
import { regionLevel } from '../lib/body-geometry-level.js'
import { escrever, lerContorno } from './forma.ts'
import { moldar, pele } from './corpo.ts'

let PRONTO = null, PEDIDO = null
/** Os contornos já lidos: { male: { front: { vb, blend, partes: [[músculo, passos]] }, back }, female }. */
export function useContornos() {
  const [c, setC] = useState(PRONTO)
  useEffect(() => {
    if (PRONTO) return
    let vivo = true
    PEDIDO ||= import('../lib/body-geometry.js').then(m => {
      PRONTO = Object.fromEntries(Object.entries(m.default).map(([tipo, vistas]) => [tipo, Object.fromEntries(Object.entries(vistas).map(([v, x]) =>
        [v, { vb: x.vb.split(' ').map(Number), blend: x.blend, partes: [...INERT, ...MUSCLES].flatMap(s => (x.p[s] || []).map(d => [s, lerContorno(d)])) }]))]))
      return PRONTO
    })
    PEDIDO.then(x => { if (vivo) setC(x) }).catch(() => { PEDIDO = null })
    return () => { vivo = false }
  }, [])
  return c
}

const MARGEM = 60   // espaço dos lados para o corpo crescer sem mudar de escala
export const caixa = v => [v.vb[0] - MARGEM, v.vb[1] - 28, v.vb[2] + 2 * MARGEM, v.vb[3] + 56]

const desenhar = (vista, corpo, lado) => { const m = moldar(corpo, lado); return vista.partes.map(([s, p]) => [s, escrever(p, (x, y) => m.ponto(s, x, y))]) }

/**
 * Um boneco, numa vista. `corpo` dá a forma, `carga` pinta os músculos treinados e `sombra` é outro corpo,
 * desenhado só no contorno por trás (o de agora, enquanto se mexe na meta).
 */
export default function Boneco({ corpo, vista = 'front', carga, sombra, rotulo, className = '', children, svgRef, ...rest }) {
  const contornos = useContornos()
  const v = contornos?.[corpo.tipo][vista]
  const partes = useMemo(() => v && desenhar(v, corpo, vista), [v, corpo, vista])
  const fundo = useMemo(() => v && sombra && desenhar(v, sombra, vista), [v, sombra, vista])
  const niveis = useMemo(() => levelsOf(carga || {}), [carga])
  if (!v) return <div className={'pp-boneco vazio ' + className} aria-hidden="true" />
  const { camada, nitidez } = pele(corpo)
  const s = sombra && pele(sombra).camada
  return <svg ref={svgRef} className={'pp-boneco ' + className} viewBox={caixa(v).join(' ')} role={rotulo ? 'img' : undefined} aria-label={rotulo} aria-hidden={rotulo ? undefined : 'true'} {...rest}>
    {fundo && <>
      <g className="pp-sombra" style={{ strokeWidth: s + 9 }}>{fundo.map(([, d], i) => <path key={i} d={d} />)}</g>
      <g className="pp-sombra dentro" style={{ strokeWidth: s + 3 }}>{fundo.map(([, d], i) => <path key={i} d={d} />)}</g>
    </>}
    <g className="pp-pele" style={{ strokeWidth: camada + 8 }}>{partes.map(([, d], i) => <path key={i} d={d} />)}</g>
    <g style={{ opacity: nitidez }}>{partes.map(([m, d], i) => { const n = carga ? regionLevel(niveis, m, v) : 0; return n ? null : <path key={i} className={INERT.includes(m) ? 'pp-liso' : 'pp-musculo'} d={d} /> })}</g>
    {/* O músculo treinado fica com a cor cheia, mesmo com a camada por cima. */}
    {carga && partes.map(([m, d], i) => { const n = regionLevel(niveis, m, v); return n ? <path key={i} className={'pp-musculo bm-m l' + n} d={d} /> : null })}
    {children}
  </svg>
}
