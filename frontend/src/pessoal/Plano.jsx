import { useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { importPlanFile } from '../sheets.jsx'
import { uid, weekStartOf } from '../lib/format.ts'
import { closeThenNav } from '../lib/nav.js'
import { Button } from '../components/ui.jsx'
import { exOr } from '../lib/exercises.ts'
import { modeOf } from '../lib/history.ts'
import { Thumb } from '../components/Media.jsx'
import Icon from '../components/Icon.jsx'
import { partesDoNome, textoDoPlano } from './dados.ts'
import { abrir, comoFazer, Linha, nomeEx } from './comum.jsx'
import Semana, { DIAS, idsDoDia } from './Semana.jsx'
import Horarios from './Horarios.jsx'

const contar = n => `${n} ${n === 1 ? 'exercício' : 'exercícios'}`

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

/** Uma ficha: o nome, os dias em que ela entra e todos os exercícios. */
function CartaoFicha({ r, dias, onAbrir }) {
  const [titulo, detalhe] = partesDoNome(r.name)
  return <section className="card pp-ficha" aria-label={r.name}>
    <button type="button" className="pp-ficha-top" onClick={onAbrir} aria-label={'Editar ' + r.name}>
      <span className="grow">
        <span className="pp-ficha-t">{titulo}</span>
        {detalhe && <span className="ss">{detalhe}</span>}
        <span className="pp-tags">
          {dias.map(d => <span key={d} className="pp-tag dia">{DIAS[d]}</span>)}
          {!dias.length && <span className="pp-tag">Fora da semana</span>}
          <span className="pp-tag">{contar(r.ex.length)}</span>
        </span>
      </span>
      <Icon name="chevronRight" className="chev" />
    </button>
    {r.ex.length > 0 && <div className="pp-ficha-ex">{r.ex.map((e, i) =>
      <button type="button" key={e.id + '-' + i} onClick={() => comoFazer(e.id)}>
        <Thumb ex={exOr(e.id)} />
        <span className="grow"><span className="tt">{nomeEx(e.id)}</span><span className="ss">{textoDoPlano({ ...e, mode: modeOf(e) })}</span></span>
      </button>)}</div>}
  </section>
}

export default function Plano() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const arquivo = useRef(null)
  const inicio = weekStartOf(S)
  const ordem = Array.from({ length: 7 }, (_, i) => (inicio + i) % 7)
  return <div className="narrow">
    <div className="hdr"><h1>Plano</h1></div>

    <h2 className="pp-h">Minha semana</h2>
    <Semana ordem={ordem} onEscolher={dia => abrir(close => <Dia dia={dia} close={close} />)} />

    <Horarios ordem={ordem} />

    <h2 className="pp-h">Minhas fichas</h2>
    {S.routines.map(r => <CartaoFicha key={r.id} r={r} dias={ordem.filter(d => idsDoDia(S, d).includes(r.id))} onAbrir={() => nav('/plan/r/' + r.id)} />)}
    <div style={{ height: 12 }} />
    <Button variant="primary" icon="plus" onClick={() => novaFicha(nav)}>Nova ficha</Button>
    <div style={{ height: 8 }} />
    <Button variant="ghost" icon="download" onClick={() => arquivo.current.click()}>Importar ficha de um arquivo</Button>
    <input ref={arquivo} type="file" accept=".json,application/json" hidden data-importar-ficha
      onChange={e => { importPlanFile(e.target.files[0]); e.target.value = '' }} />
  </div>
}
