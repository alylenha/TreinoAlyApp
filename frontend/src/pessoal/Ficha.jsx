import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { confirmSheet } from '../sheets.jsx'
import { cleanupSg, moveRoutineEntry, modeOf, pickedExerciseConfig } from '../lib/history.ts'
import { deleteRoutine } from '../lib/routines.ts'
import { exOr } from '../lib/exercises.ts'
import { Thumb } from '../components/Media.jsx'
import Icon from '../components/Icon.jsx'
import { Button, Stepper } from '../components/ui.jsx'
import { textoDoPlano } from './dados.ts'
import { comoFazer, nomeEx, Voltar } from './comum.jsx'
import { escolherExercicio } from './Escolher.jsx'

function Campo({ nome, ...p }) {
  return <div><span>{nome}</span><Stepper decimal={false} ariaLabel={nome} {...p} /></div>
}

function Exercicio({ e, aberto, onAbrir, mudar, mover, tirar }) {
  const modo = modeOf(e)
  const lado = e.side ? 2 : 1
  const porLado = e.side ? ' por lado' : ''
  return <div className={'card pp-ex' + (aberto ? ' aberto' : '')}>
    <button type="button" className="pp-ex-top" aria-expanded={aberto} onClick={onAbrir}>
      <Thumb ex={exOr(e.id)} />
      <span className="grow"><span className="tt">{nomeEx(e.id)}</span><span className="ss">{textoDoPlano({ ...e, mode: modo })}</span></span>
      <Icon name={aberto ? 'chevronUp' : 'chevronDown'} className="chev" />
    </button>
    {aberto && <>
      <div className="pp-form">
        <Campo nome="Séries" value={e.sets || 1} min={1} max={10} onChange={v => mudar(x => { x.sets = v })} />
        {modo === 'reps' && <>
          <Campo nome={'Repetições, mínimo' + porLado} value={(e.repsMin || e.reps) / lado} min={1} max={100}
            onChange={v => mudar(x => { x.repsMin = v * lado; if (x.reps < x.repsMin) x.reps = x.repsMin; if (x.repsMin === x.reps) delete x.repsMin })} />
          <Campo nome={'Repetições, máximo' + porLado} value={e.reps / lado} min={1} max={100}
            onChange={v => mudar(x => { const min = x.repsMin || x.reps; x.reps = v * lado; if (min < x.reps) x.repsMin = min; else delete x.repsMin })} />
        </>}
        {modo === 'time' && <Campo nome={'Segundos' + porLado} value={e.sec || 30} min={5} max={600} step={5} onChange={v => mudar(x => { x.sec = v })} />}
        {modo === 'cardio' && <Campo nome="Minutos" value={e.min || 20} min={1} max={300} onChange={v => mudar(x => { x.min = v })} />}
        {modo === 'distance' && <Campo nome="Metros" value={e.m || 20} min={1} max={1000} step={5} onChange={v => mudar(x => { x.m = v })} />}
        <Campo nome="Descanso (s)" value={e.restSec || 90} min={15} max={600} step={15} onChange={v => mudar(x => { x.restSec = v; delete x.restOff })} />
      </div>
      <textarea className="input" rows={2} value={e.note || ''} placeholder="Anotação" aria-label={'Anotação de ' + nomeEx(e.id)}
        onChange={ev => mudar(x => { if (ev.target.value) x.note = ev.target.value; else delete x.note })} />
      <div className="pp-acoes">
        <button onClick={() => comoFazer(e.id)}><Icon name="info" />Como fazer</button>
        <button onClick={() => mover(-1)}><Icon name="arrowUp" />Subir</button>
        <button onClick={() => mover(1)}><Icon name="arrowDown" />Descer</button>
        <button onClick={tirar}><Icon name="trash" />Tirar</button>
      </div>
    </>}
  </div>
}

export default function Ficha() {
  const nav = useNavigate()
  const { id } = useParams()
  const r = useStore(s => s.S.routines.find(x => x.id === id))
  const [aberto, setAberto] = useState(null)
  if (!r) return <Navigate to="/plan" replace />
  const mudar = fn => useStore.getState().update(s => { fn(s.routines.find(x => x.id === id), s) })
  const mover = (i, dir) => {
    const nova = moveRoutineEntry(r.ex, i, dir)
    if (!nova) return
    mudar(x => { x.ex = nova })
    setAberto(nova.indexOf(r.ex[i]))
  }
  const apagar = () => confirmSheet({
    title: `Apagar “${r.name}”?`, message: 'Os treinos já feitos continuam no histórico.', confirmText: 'Apagar', danger: true,
    onConfirm: () => { useStore.getState().update(s => { deleteRoutine(s, id) }); nav('/plan', { replace: true }) },
  })
  return <div className="narrow">
    <div className="hdr whdr-bar">
      <Voltar para="/plan" titulo="Voltar ao plano" onClick={() => nav('/plan')} />
      <input className="input pp-nome" value={r.name} aria-label="Nome da ficha" onChange={e => mudar(x => { x.name = e.target.value })}
        onBlur={() => { if (!r.name.trim()) mudar(x => { x.name = 'Minha ficha' }) }} />
    </div>
    {r.ex.map((e, i) => <Exercicio key={e.id + '-' + i} e={e} aberto={aberto === i} onAbrir={() => setAberto(aberto === i ? null : i)}
      mudar={fn => mudar(x => fn(x.ex[i]))} mover={dir => mover(i, dir)}
      tirar={() => { setAberto(null); mudar(x => { x.ex.splice(i, 1); cleanupSg(x.ex) }) }} />)}
    {!r.ex.length && <div className="empty">Nenhum exercício ainda.</div>}
    <Button variant="primary" icon="plus" onClick={() => escolherExercicio(ex => {
      mudar((x, s) => { x.ex.push({ id: ex.id, ...pickedExerciseConfig(ex.id, undefined, s) }) })
    })}>Adicionar exercício</Button>
    <div style={{ height: 8 }} />
    <Button variant="ghost" icon="trash" onClick={apagar}>Apagar ficha</Button>
  </div>
}
