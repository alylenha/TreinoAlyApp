import { useMemo, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { loadOfWorkouts, rankOf } from '../lib/muscles.ts'
import { workoutAt } from '../lib/history.ts'
import { fmtDate, todayISO } from '../lib/format.ts'
import BodyMap from '../components/BodyMap.jsx'
import LineChart from '../components/LineChart.jsx'
import DateField from '../components/DateField.jsx'
import { Button, NumberField } from '../components/ui.jsx'
import { CIRCUNFERENCIAS, CORPO, gravarMedidas, historico, medidasDoDia, pontosDe, quadroDeMedidas } from './dados.ts'
import { abrir, abrirFeito, Linha } from './comum.jsx'

const num = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
const PRIMEIROS = 5

function Registrar({ close }) {
  const S = useStore(s => s.S)
  const [d, setD] = useState(todayISO())
  const [v, setV] = useState(() => medidasDoDia(S, todayISO()))
  const campo = c => <label key={c.key}><span>{c.nome}</span><span className="pp-un"><NumberField nullable className="input" placeholder="–" value={v[c.key]}
    onChange={x => setV(a => ({ ...a, [c.key]: x }))} />{c.unidade}</span></label>
  const salvar = () => {
    if (v.bodyFat != null && (v.bodyFat < 0 || v.bodyFat > 70)) { useUI.getState().toast('Confira a gordura: é uma porcentagem'); return }
    useStore.getState().update(s => gravarMedidas(s, d, v))
    close(); useUI.getState().toast('Medidas salvas')
  }
  return <>
    <h3>Registrar medidas</h3>
    <p className="small muted">Preencha só o que mediu.</p>
    <div className="pp-form">
      <div><span>Dia</span><DateField value={d} max={todayISO()} onChange={x => { setD(x); setV(medidasDoDia(S, x)) }} label="Dia" /></div>
      {CORPO.map(campo)}{CIRCUNFERENCIAS.map(campo)}
    </div>
    <Button variant="primary" disabled={!d || d > todayISO()} onClick={salvar}>Salvar</Button>
  </>
}

function Grafico({ m }) {
  const S = useStore(s => s.S)
  const pontos = useMemo(() => pontosDe(S, m.key), [S, m.key])
  return <>
    <h3>{m.nome}</h3>
    <LineChart points={pontos} unit={' ' + m.unidade} h={190} ariaLabel={m.nome} />
    <div className="list">{[...pontos].reverse().slice(0, 12).map((p, i) => <div key={i} className="item"><span className="grow">{fmtDate(p.d, true)}</span><b>{num(p.y)} {m.unidade}</b></div>)}</div>
  </>
}

export default function Evolucao() {
  const S = useStore(s => s.S)
  const [todos, setTodos] = useState(false)
  const quadro = quadroDeMedidas(S)
  const feitos = historico(S)
  const carga = useMemo(() => loadOfWorkouts(S.workouts.filter(w => workoutAt(w) > Date.now() - 7 * 86400000)), [S.workouts])
  return <div className="narrow">
    <div className="hdr"><h1>Evolução</h1></div>

    <h2 className="pp-h">Medidas</h2>
    {quadro.length > 0 ? <div className="list">{quadro.map(m => <Linha key={m.key} titulo={m.nome}
      sub={m.muda == null ? null : m.muda === 0 ? 'Sem mudança' : `${m.muda > 0 ? '+' : '−'}${num(Math.abs(m.muda))} ${m.unidade} desde a anterior`}
      valor={`${num(m.valor)} ${m.unidade}`} onClick={() => abrir(() => <Grafico m={m} />)} />)}</div>
      : <p className="muted">Registre peso, gordura e circunferências para acompanhar aqui.</p>}
    <div style={{ height: 12 }} />
    <Button variant="primary" icon="plus" onClick={() => abrir(close => <Registrar close={close} />)}>Registrar medidas</Button>

    <h2 className="pp-h">Mapa corporal</h2>
    <div className="card"><p className="small muted" style={{ margin: '0 0 12px' }}>Músculos treinados na musculação nos últimos 7 dias. Quanto mais forte a cor, mais séries.</p>
      <BodyMap load={carga} body={S.body} hits={rankOf(carga).worked} /></div>

    <h2 className="pp-h">Histórico</h2>
    {feitos.length > 0 ? <div className="list">{(todos ? feitos : feitos.slice(0, PRIMEIROS)).map(f =>
      <Linha key={f.id} titulo={f.nome} sub={`${fmtDate(f.d, true)} · ${f.detalhe}`} onClick={() => abrirFeito(f)} />)}</div>
      : <p className="muted">Seus treinos e aulas aparecem aqui.</p>}
    {!todos && feitos.length > PRIMEIROS && <Button variant="ghost" onClick={() => setTodos(true)}>Ver todos ({feitos.length})</Button>}
  </div>
}
