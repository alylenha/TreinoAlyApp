import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { loadOfWorkouts, MUSCLE_NAME, rankOf } from '../lib/muscles.ts'
import { t } from '../lib/i18n.js'
import { workoutAt } from '../lib/history.ts'
import { fmtDate, todayISO } from '../lib/format.ts'
import BodyMap from '../components/BodyMap.jsx'
import LineChart from '../components/LineChart.jsx'
import DateField from '../components/DateField.jsx'
import { Button, NumberField } from '../components/ui.jsx'
import { CIRCUNFERENCIAS, CORPO, gravarMedidas, historico, medidasDoDia, pontosDe, quadroDeMedidas } from './dados.ts'
import { abrir, abrirFeito, Linha } from './comum.jsx'
import Boneco from './Boneco.jsx'
import { corpoDaMeta, corpoDe, extras, mudancas } from './corpo.ts'
import { planoSalvo, semanaDoPlano } from './planoDaMeta.ts'
import { EscolherCorpo, ListaDeMudancas } from './Meta.jsx'

const num = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
const PRIMEIROS = 5

function Registrar({ close }) {
  const S = useStore(s => s.S)
  const [d, setD] = useState(todayISO())
  const [v, setV] = useState(() => medidasDoDia(S, todayISO()))
  const campo = c => <label key={c.key}><span>{c.nome}{c.key === 'culote' && <small>volta nas duas coxas, no ponto mais largo do alto</small>}</span><span className="pp-un"><NumberField nullable className="input" placeholder="–" value={v[c.key]}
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

function Grafico({ m, ajustar }) {
  const S = useStore(s => s.S)
  const pontos = useMemo(() => pontosDe(S, m.key), [S, m.key])
  return <>
    <h3>{m.nome}</h3>
    <LineChart points={pontos} unit={' ' + m.unidade} h={190} ariaLabel={m.nome} />
    <div className="list">{[...pontos].reverse().slice(0, 12).map((p, i) => <div key={i} className="item"><span className="grow">{fmtDate(p.d, true)}</span><b>{num(p.y)} {m.unidade}</b></div>)}</div>
    {ajustar && <><div style={{ height: 12 }} /><Button variant="primary" onClick={ajustar}>Ajustar medidas</Button></>}
  </>
}

/** O corpo de agora ao lado do corpo da meta. */
function MeuCorpo({ corpo }) {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const [vista, setVista] = useState('front')
  const meta = extras(S).metaCorpo
  const plano = planoSalvo(S)
  const alvo = useMemo(() => (meta ? corpoDaMeta(corpo, meta) : null), [corpo, meta])
  const estimadas = corpo.medidas.size < 8
  return <div className="card">
    <div className="pp-lado-a-lado">
      <figure><figcaption>Agora</figcaption><Boneco corpo={corpo} vista={vista} rotulo="Seu corpo agora" /></figure>
      {alvo ? <figure className="meta"><figcaption>Meta</figcaption><Boneco corpo={alvo} vista={vista} rotulo="Seu corpo na meta" /></figure>
        : <button type="button" className="pp-sem-meta" onClick={() => nav('/evolucao/meta')}><b>Meta</b><span>Desenhe como você quer ficar</span></button>}
    </div>
    <div className="pp-extra">
      <button type="button" onClick={() => setVista(v => (v === 'front' ? 'back' : 'front'))}>{vista === 'front' ? 'Ver de costas' : 'Ver de frente'}</button>
      <button type="button" onClick={() => abrir(close => <EscolherCorpo close={close} />)}>Corpo e altura</button>
    </div>
    <Button icon="pencil" onClick={() => nav('/evolucao/medidas')}>Ajustar cada medida</Button>
    {meta && <ListaDeMudancas itens={mudancas(corpo, meta)} />}
    {plano && semanaDoPlano(plano).acabou && <p className="small">As 4 semanas do plano acabaram. Registre as medidas de novo e veja quanto andou.</p>}
    <p className="small muted">{estimadas ? 'Onde falta medida, o boneco estima pelo peso, altura e gordura. ' : ''}As diferenças aparecem um pouco maiores do que são, para dar para ver.</p>
    <Button variant="primary" onClick={() => nav(meta ? '/evolucao/plano' : '/evolucao/meta')}>{meta ? 'Ver plano da meta' : 'Criar meta'}</Button>
    {meta && <Button variant="ghost" onClick={() => nav('/evolucao/meta')}>Mudar a meta</Button>}
  </div>
}

export default function Evolucao() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const [todos, setTodos] = useState(false)
  const quadro = quadroDeMedidas(S)
  const corpo = useMemo(() => corpoDe(S), [S])
  const escolhido = extras(S).bonecoEscolhido
  const feitos = historico(S)
  const carga = useMemo(() => loadOfWorkouts(S.workouts.filter(w => workoutAt(w) > Date.now() - 7 * 86400000)), [S.workouts])
  return <div className="narrow">
    <div className="hdr"><h1>Evolução</h1></div>

    <h2 className="pp-h">Meu corpo</h2>
    {escolhido ? <MeuCorpo corpo={corpo} /> : <div className="card">
      <p style={{ marginTop: 0 }}>Um boneco com a forma das suas medidas, e uma meta que você desenha nele.</p>
      <Button variant="primary" onClick={() => abrir(close => <EscolherCorpo close={close} />)}>Montar meu boneco</Button></div>}

    <h2 className="pp-h">Medidas</h2>
    {quadro.length > 0 ? <div className="list">{quadro.map(m => <Linha key={m.key} titulo={m.nome}
      sub={m.muda == null ? null : m.muda === 0 ? 'Sem mudança' : `${m.muda > 0 ? '+' : '−'}${num(Math.abs(m.muda))} ${m.unidade} desde a anterior`}
      valor={`${num(m.valor)} ${m.unidade}`} onClick={() => abrir(close => <Grafico m={m} ajustar={escolhido && (() => { close(); nav('/evolucao/medidas') })} />)} />)}</div>
      : <p className="muted">Registre peso, gordura e circunferências para acompanhar aqui.</p>}
    <div style={{ height: 12 }} />
    <Button variant="primary" icon="plus" onClick={() => abrir(close => <Registrar close={close} />)}>Registrar medidas</Button>

    <h2 className="pp-h">Mapa corporal</h2>
    <div className="card"><p className="small muted" style={{ margin: '0 0 12px' }}>Músculos treinados na musculação nos últimos 7 dias. Quanto mais forte a cor, mais séries.</p>
      {escolhido ? <div className="pp-lado-a-lado"><Boneco corpo={corpo} carga={carga} rotulo={rankOf(carga).worked.length ? 'Músculos treinados: ' + rankOf(carga).worked.map(m => t(MUSCLE_NAME[m])).join(', ') : 'Nenhum músculo treinado ainda'} /><Boneco corpo={corpo} carga={carga} vista="back" /></div>
        : <BodyMap load={carga} body={S.body} hits={rankOf(carga).worked} />}</div>

    <h2 className="pp-h">Histórico</h2>
    {feitos.length > 0 ? <div className="list">{(todos ? feitos : feitos.slice(0, PRIMEIROS)).map(f =>
      <Linha key={f.id} titulo={f.nome} sub={`${fmtDate(f.d, true)} · ${f.detalhe}`} onClick={() => abrirFeito(f)} />)}</div>
      : <p className="muted">Seus treinos e aulas aparecem aqui.</p>}
    {!todos && feitos.length > PRIMEIROS && <Button variant="ghost" onClick={() => setTodos(true)}>Ver todos ({feitos.length})</Button>}
  </div>
}
