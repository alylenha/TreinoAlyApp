import { useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { importPlanFile } from '../sheets.jsx'
import { uid, weekStartOf } from '../lib/format.ts'
import { closeThenNav } from '../lib/nav.js'
import { Button } from '../components/ui.jsx'
import { abrir, Linha } from './comum.jsx'

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const idsDoDia = (S, dia) => [].concat(S.week[dia] || []).filter(id => S.routines.some(r => r.id === id))
const nomes = (S, dia) => idsDoDia(S, dia).map(id => S.routines.find(r => r.id === id).name).join(' + ')

export function novaFicha(ir) {
  const id = uid()
  useStore.getState().update(s => { s.routines.push({ id, name: 'Nova ficha', emoji: 'dumbbell', ex: [], prog: 'double' }) })
  ir('/plan/r/' + id)
}

function Dia({ dia, close }) {
  const S = useStore(s => s.S)
  const ids = idsDoDia(S, dia)
  const gravar = novos => useStore.getState().update(s => { if (novos.length) s.week[dia] = novos; else delete s.week[dia] })
  return <>
    <h3>{DIAS[dia]}</h3>
    <div className="list">
      <Linha titulo="Sem musculação" icone={ids.length ? null : 'check'} onClick={() => { gravar([]); close() }} />
      {S.routines.map(r => <Linha key={r.id} titulo={r.name} icone={ids.includes(r.id) ? 'check' : null}
        onClick={() => gravar(ids.includes(r.id) ? ids.filter(x => x !== r.id) : [...ids, r.id])} />)}
    </div>
    <div style={{ height: 14 }} />
    <Button variant="primary" onClick={close}>Pronto</Button>
    {!S.routines.length && <Button variant="ghost" onClick={() => novaFicha(to => closeThenNav(close, to))}>Criar ficha</Button>}
  </>
}

export default function Plano() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const arquivo = useRef(null)
  const inicio = weekStartOf(S)
  return <div className="narrow">
    <div className="hdr"><h1>Plano</h1></div>

    <h2 className="pp-h">Minha semana</h2>
    <div className="list">{Array.from({ length: 7 }, (_, i) => (inicio + i) % 7).map(dia =>
      <Linha key={dia} titulo={DIAS[dia]} sub={nomes(S, dia) || 'Sem musculação'} onClick={() => abrir(close => <Dia dia={dia} close={close} />)} />)}</div>

    <h2 className="pp-h">Minhas fichas</h2>
    {S.routines.length > 0 && <div className="list">{S.routines.map(r =>
      <Linha key={r.id} titulo={r.name} sub={`${r.ex.length} exercícios`} onClick={() => nav('/plan/r/' + r.id)} />)}</div>}
    <div style={{ height: 12 }} />
    <Button variant="primary" icon="plus" onClick={() => novaFicha(nav)}>Nova ficha</Button>
    <div style={{ height: 8 }} />
    <Button variant="ghost" icon="download" onClick={() => arquivo.current.click()}>Importar ficha de um arquivo</Button>
    <input ref={arquivo} type="file" accept=".json,application/json" hidden data-importar-ficha
      onChange={e => { importPlanFile(e.target.files[0]); e.target.value = '' }} />
  </div>
}
