import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { beginWorkout } from '../sheets.jsx'
import { effectiveRoutineIds, effectiveRoutines } from '../lib/history.ts'
import { todayISO, isoOf, weekDayOffset, weekStartOf } from '../lib/format.ts'
import { OWNER, backupDue, greeting, snoozeBackup } from '../lib/personal.ts'
import Icon from '../components/Icon.jsx'
import { Button } from '../components/ui.jsx'
import { historico } from './dados.ts'
import { salvarBackup } from './backup.js'
import { abrirAula } from './Aula.jsx'
import { abrirFeito, Linha } from './comum.jsx'
import Frequencia from './Frequencia.jsx'
import { aulasDo } from './planoDaMeta.ts'

const DIAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

function EscolherTreino({ close }) {
  const S = useStore(s => s.S)
  const ir = ids => { close(); beginWorkout(ids, null) }
  return <>
    <h3>Qual treino?</h3>
    <div className="list">
      {S.routines.map(r => <Linha key={r.id} titulo={r.name} sub={`${r.ex.length} exercícios`} onClick={() => ir([r.id])} />)}
      <Linha titulo="Treino livre" sub="Escolha os exercícios na hora" onClick={() => ir([])} />
    </div>
  </>
}

export default function Hoje() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const [semBackup, setSemBackup] = useState(() => backupDue(S))
  const hoje = todayISO()
  const agora = new Date()
  const fichas = effectiveRoutines(S, hoje)
  const feitos = historico(S)
  const deHoje = feitos.filter(f => f.d === hoje)
  const treinou = deHoje.some(f => f.tipo === 'treino')
  const diasFeitos = new Set(feitos.map(f => f.d))
  const inicio = new Date(agora)
  inicio.setDate(agora.getDate() - weekDayOffset(agora.getDay(), weekStartOf(S)))
  const semana = Array.from({ length: 7 }, (_, i) => { const d = new Date(inicio); d.setDate(inicio.getDate() + i); return d })
  const aulas = aulasDo(S, agora.getDay()).filter(a => !deHoje.some(f => f.nome === a.nome))
  const escolher = () => useUI.getState().openSheet(close => <EscolherTreino close={close} />)

  const [rotulo, titulo, botao, acao] = S.active
    ? ['Em andamento', S.active.name, 'Continuar', () => nav('/workout')]
    : fichas.length && !treinou
      ? ['Treino de hoje', fichas.map(r => r.name).join(' + '), 'Começar', () => beginWorkout(effectiveRoutineIds(S, hoje), null)]
      : [null]

  return <div className="narrow">
    <div className="hdr">
      <div><h1>{greeting()}, <b>{OWNER}</b></h1>
        <div className="sub">{agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</div></div>
      <button className="iconbtn" onClick={() => nav('/settings')} aria-label="Ajustes"><Icon name="gear" /></button>
    </div>

    <div className="ps-home"><div className="week">
      {semana.map(d => {
        const iso = isoOf(d), feito = diasFeitos.has(iso)
        return <div key={iso} className={'wday' + (iso === hoje ? ' today' : '') + (feito ? ' is-done' : '')}>
          <div className="lbl">{DIAS[d.getDay()]}</div><div className="num">{d.getDate()}</div>
          <div className={'dot' + (feito ? ' done' : effectiveRoutineIds(S, iso).length ? ' plan' : '')} />
          <span className="vh">{feito ? 'feito' : ''}</span></div>
      })}
    </div></div>

    {rotulo ? <div className="pp-hoje">
      <div><div className="pp-rot">{rotulo}</div><div className="pp-tit">{titulo}</div>
        {!S.active && <div className="pp-rot">{fichas.reduce((n, r) => n + r.ex.length, 0)} exercícios</div>}</div>
      <button onClick={acao}>{botao}</button>
    </div> : <div className="pp-hoje calmo">
      <div><div className="pp-tit">{treinou ? 'Treino de hoje feito' : S.routines.length ? 'Hoje não tem musculação' : 'Você ainda não tem ficha'}</div></div>
      {!treinou && !S.routines.length && <button onClick={() => nav('/plan')}>Montar</button>}
    </div>}
    {!S.active && <Button variant="ghost" onClick={escolher}>Fazer outro treino</Button>}

    {aulas.length > 0 && <><h2 className="pp-h">Aulas de hoje</h2>
      <div className="list">{aulas.map(a => <Linha key={a.tipo} titulo={a.nome} sub={a.texto} onClick={() => abrirAula(a.tipo)} />)}</div></>}

    <h2 className="pp-h">Registrar aula</h2>
    <div className="pp-dupla">
      <button onClick={() => abrirAula('pilates')}><Icon name="stretch" />Pilates</button>
      <button onClick={() => abrirAula('natacao')}><Icon name="swim" />Natação</button>
    </div>

    <Frequencia feitos={feitos} hoje={hoje} />

    {deHoje.length > 0 && <>
      <h2 className="pp-h">Feito hoje</h2>
      <div className="list">{deHoje.map(f => <Linha key={f.id} titulo={f.nome} sub={f.detalhe} onClick={() => abrirFeito(f)} />)}</div>
    </>}

    {semBackup != null && <div className="card" style={{ marginTop: 20 }}>
      <b>Hora do backup</b>
      <p className="small muted" style={{ margin: '4px 0 12px' }}>Seus dados estão só neste aparelho, há {semBackup} dias sem cópia.</p>
      <Button variant="primary" onClick={async () => { if (await salvarBackup()) setSemBackup(null) }}>Salvar backup</Button>
      <div style={{ height: 8 }} />
      <Button variant="ghost" onClick={() => { snoozeBackup(); setSemBackup(null) }}>Lembrar em 3 dias</Button>
    </div>}
  </div>
}
