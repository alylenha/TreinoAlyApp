import { useState } from 'react'
import { fmtDate } from '../lib/format.ts'
import Icon from '../components/Icon.jsx'
import { Segmented } from '../components/ui.jsx'
import { frequencia, limitesDoPeriodo } from './dados.ts'

const FILTROS = [{ value: 'ano', label: 'Ano' }, { value: 'mes', label: 'Mês' }, { value: '90', label: '90 dias' }]
const COLUNAS = { ano: 25, mes: 10, 90: 15 }

/** Um quadrado por dia, linha por linha, do mais antigo ao mais novo. Tocar ou passar o dedo diz o dia e o que foi feito. */
export default function Frequencia({ feitos, hoje }) {
  const [periodo, setPeriodo] = useState('90')
  const [atras, setAtras] = useState(0)
  const [sel, setSel] = useState(null)
  const { de, ate } = limitesDoPeriodo(periodo, hoje, atras)
  const dias = frequencia(feitos, de, ate)
  const colunas = COLUNAS[periodo]
  const total = dias.filter(x => x.feitos.length).length
  const fim = dias.length - 1
  const escolhido = Math.min(fim, sel ?? Math.max(0, dias.findLastIndex(x => x.d <= hoje)))
  const escrever = x => `${fmtDate(x.d, true, true)}: ${x.feitos.join(', ') || (x.d > hoje ? 'ainda não chegou' : 'sem treino')}`
  const nome = periodo === 'ano' ? de.slice(0, 4) : new Date(de + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  const unidade = periodo === 'ano' ? 'Ano' : 'Mês'
  const temAntes = feitos.some(f => f.d < de)

  const apontar = e => {
    const r = e.currentTarget.getBoundingClientRect()
    const entre = (v, n) => Math.min(n - 1, Math.max(0, Math.floor(v * n)))
    const linha = entre((e.clientY - r.top) / r.height, Math.ceil(dias.length / colunas))
    const i = Math.min(fim, linha * colunas + entre((e.clientX - r.left) / r.width, colunas))
    // No celular o dia fica escolhido depois do toque; tocar nele de novo volta ao total.
    setSel(e.type === 'pointerdown' && e.pointerType === 'touch' && i === sel ? null : i)
  }
  const teclar = e => {
    const passo = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -colunas, ArrowDown: colunas }[e.key]
    if (!passo) return
    e.preventDefault()
    setSel(Math.min(fim, Math.max(0, escolhido + passo)))
  }
  const soltar = () => setSel(null)

  return <>
    <h2 className="pp-h">Frequência</h2>
    <div className="card pp-freq">
      <Segmented options={FILTROS} value={periodo} onChange={v => { setPeriodo(v); setAtras(0); setSel(null) }} />
      {periodo !== '90' && <div className="pp-freq-n">
        <button onClick={() => setAtras(atras + 1)} disabled={!temAntes} aria-label={`${unidade} anterior`}><Icon name="chevronLeft" /></button>
        <span aria-live="polite">{nome}</span>
        <button onClick={() => setAtras(atras - 1)} disabled={!atras} aria-label={`${unidade} seguinte`}><Icon name="chevronRight" /></button>
      </div>}
      <p>{sel == null ? <span><b>{total} {total === 1 ? 'dia' : 'dias'}</b> com treino{periodo === '90' && ' nos últimos 90 dias'}</span> : escrever(dias[escolhido])}</p>
      <div className="pp-freq-g" style={{ '--col': colunas }} role="slider" tabIndex={0} aria-label="Frequência por dia"
        aria-valuemin={1} aria-valuemax={dias.length} aria-valuenow={escolhido + 1} aria-valuetext={escrever(dias[escolhido])}
        onPointerDown={apontar} onPointerMove={apontar} onKeyDown={teclar}
        onPointerLeave={e => { if (e.pointerType !== 'touch') soltar() }} onPointerCancel={soltar} onBlur={soltar}>
        {dias.map((x, i) => <i key={x.d} className={[x.feitos.length && 'on', x.d > hoje && 'futuro', i === sel && 'sel'].filter(Boolean).join(' ')} />)}
      </div>
      <div className="pp-freq-l" aria-hidden="true"><i className="on" />Com treino<i />Sem treino</div>
    </div>
  </>
}
