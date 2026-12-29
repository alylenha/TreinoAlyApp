import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { confirmSheet, finishWorkoutNow, swapActiveWorkoutToBackup } from '../sheets.jsx'
import { bestWeightForEntry, cleanupSg, isBw, isPerSide, lastEntryFor, modeOf, pickedExerciseConfig, removeLastSet } from '../lib/history.ts'
import { buildSessionEntry } from '../lib/session-start.js'
import { restSecFor } from '../lib/supersetFlow.js'
import { isWarmupRow, makeSideSet } from '../lib/workout-model.ts'
import { isPaused, resumeWorkout } from '../lib/workout-pause.js'
import { exOr } from '../lib/exercises.ts'
import { beep, unlock, vibrate } from '../lib/sound.js'
import { Thumb } from '../components/Media.jsx'
import Elapsed from '../components/Elapsed.jsx'
import Icon from '../components/Icon.jsx'
import { Button, NumberField } from '../components/ui.jsx'
import { alternarSerie, historico, mudarSerie, textoDasSeries, textoDoPlano, valorDaSerie } from './dados.ts'
import { abrir, comoFazer, Linha, nomeEx } from './comum.jsx'
import { escolherExercicio } from './Escolher.jsx'
import Mostrador from './Mostrador.jsx'
import { Tatil } from './tato.jsx'

const store = () => useStore.getState()
const mudarEx = (idx, fn) => store().update(s => { if (s.active?.entries[idx]) fn(s.active.entries[idx], s) }, true)
const cfgDe = e => ({ ...(e.target || {}), id: e.id })
const pronto = e => e.sets.length > 0 && e.sets.every(x => x.done)

/* Marca a série, toca o descanso e devolve se o exercício acabou. */
function marcar(idx, i) {
  document.activeElement?.blur?.()
  mudarEx(idx, (e, s) => {
    e.sets[i] = alternarSerie(e.sets[i])
    delete e.sets[i].planSec
    if (e.sets[i].done && isPaused(s.active)) resumeWorkout(s.active)
    if (pronto(e)) e.topW = bestWeightForEntry(e) || null
  })
  const { S } = store()
  const { entries } = S.active
  if (!entries[idx].sets[i].done) return false
  beep(S.sound, 1040, 0.12); vibrate(30)
  if (entries.every(pronto)) useUI.getState().stopRest()
  // Entre os dois lados de um exercício de tempo não há descanso: é só virar.
  else if (!(entries[idx].sets[i].side === 'L' && !entries[idx].sets[i + 1]?.done)) useUI.getState().startRest(restSecFor(entries, [idx], S.restSec), idx, { forSet: i })
  return pronto(entries[idx])
}

function novaSerie(e) {
  const u = e.sets[e.sets.length - 1] || {}
  const modo = modeOf(cfgDe(e))
  const lado = isPerSide(cfgDe(e))
  if (modo === 'time') {
    const s = { sec: u.sec || e.target?.sec || 30, w: u.w || 0, done: false }
    return lado ? [{ ...s, side: 'L' }, { ...s, side: 'R' }] : [s]
  }
  if (modo === 'cardio') return [{ min: u.min || e.target?.min || 20, speed: u.speed || e.target?.speed || 8, done: false }]
  if (modo === 'distance') return [{ m: u.m || e.target?.m || 20, w: u.w || 0, done: false }]
  const s = { w: u.w || 0, r: u.r || e.target?.reps || 10, done: false }
  return [lado ? makeSideSet(s) : s]
}

/* A contagem de uma série por tempo; ao fim ela grava os segundos e marca a série. */
function cronometrar(idx, i, onMarcar) {
  const { id, sets } = store().S.active.entries[idx]
  unlock(store().S.sound)
  useUI.getState().startWork(sets[i].sec || 30, nomeEx(id), (feito, { abandoned } = {}) => {
    if (abandoned || store().S.active?.entries[idx]?.id !== id || !store().S.active.entries[idx].sets[i]) return
    mudarEx(idx, x => { x.sets[i].sec = feito })
    if (!store().S.active.entries[idx].sets[i].done) onMarcar(i)
  }, { idx, i, id })
}

function Serie({ e, i, idx, numero, colunas, onMarcar }) {
  const s = e.sets[i]
  const nome = isWarmupRow(s) ? 'Aquecimento' : `Série ${numero}`
  const ladoTxt = s.side === 'L' ? 'esq.' : s.side === 'R' ? 'dir.' : ''
  return <div className={'pp-serie' + (s.done ? ' feita' : '')}>
    <span className="pp-num" aria-label={nome + ' ' + ladoTxt}>{isWarmupRow(s) ? 'Aq.' : numero}{ladoTxt && <small>{ladoTxt}</small>}</span>
    {colunas.map(([campo, rotulo, decimal]) => <NumberField key={campo} nullable decimal={decimal} className="input" placeholder="0"
      value={valorDaSerie(s, campo) || null} aria-label={`${rotulo}, ${nome} ${ladoTxt}`.trim()} onChange={v => mudarEx(idx, x => mudarSerie(x, i, campo, v))} />)}
    <Tatil marcado={!!s.done} rotulo={`${nome} ${ladoTxt} feita`} onToque={() => onMarcar(i)}>
      <span className={'chk' + (s.done ? ' on' : '')} style={{ width: 34, height: 34 }}><Icon name="check" /></span></Tatil>
  </div>
}

function Opcoes({ idx, close }) {
  const e = store().S.active.entries[idx]
  const total = store().S.active.entries.length
  const mover = dir => {
    store().update(s => { const a = s.active.entries; [a[idx], a[idx + dir]] = [a[idx + dir], a[idx]]; cleanupSg(a); s.active.cur = idx + dir }, true)
    useUI.getState().stopRest(); close()
  }
  const tirar = () => {
    close()
    const vai = () => { useUI.getState().stopWork(); useUI.getState().stopRest(); store().update(s => { s.active.entries.splice(idx, 1); cleanupSg(s.active.entries); s.active.cur = Math.max(0, Math.min(idx, s.active.entries.length - 1)) }, true) }
    if (e.sets.some(x => x.done)) confirmSheet({ title: 'Tirar este exercício?', message: 'As séries marcadas nele se perdem.', confirmText: 'Tirar', danger: true, onConfirm: vai })
    else vai()
  }
  return <>
    <h3>{nomeEx(e.id)}</h3>
    <div className="list">
      <Linha titulo="Trocar exercício" sub="Só no treino de hoje" icone="swap" onClick={() => { close(); escolherExercicio(ex => swapActiveWorkoutToBackup(idx, ex.id), { troca: e.id, reservas: e.target?.subs || [] }) }} />
      {idx > 0 && <Linha titulo="Fazer antes" icone="arrowUp" onClick={() => mover(-1)} />}
      {idx < total - 1 && <Linha titulo="Fazer depois" icone="arrowDown" onClick={() => mover(1)} />}
      <Linha titulo="Tirar do treino" icone="trash" onClick={tirar} />
    </div>
  </>
}

function Aberto({ e, idx, onMarcar }) {
  const S = useStore(s => s.S)
  const cfg = cfgDe(e)
  const modo = modeOf(cfg)
  const ultima = lastEntryFor(S, e.id, e.rid)
  const comCarga = !isBw(cfg) || e.sets.some(x => x.w > 0)
  const reps = isPerSide(cfg) ? 'Por lado' : 'Reps'
  const colunas = modo === 'cardio' ? [['min', 'Minutos', false], ['speed', 'km/h', true]]
    : [...(comCarga ? [['w', S.unit, true]] : []), modo === 'time' ? ['sec', 'Segundos', false] : modo === 'distance' ? ['m', 'Metros', false] : ['r', reps, false]]
  const vez = e.sets.findIndex(x => !x.done)
  const contam = e.sets.filter(x => !isWarmupRow(x) && x.side !== 'R').length
  const numeroDe = i => e.sets.slice(0, i + 1).filter(x => !isWarmupRow(x) && x.side !== 'R').length
  return <>
    <button type="button" className="pp-foto" onClick={() => comoFazer(e.id)}><Thumb ex={exOr(e.id)} />
      <span className="small muted">{textoDoPlano({ ...e.target, mode: modo })}{ultima && <><br />Última vez: {textoDasSeries(ultima.sets, S.unit)}</>}<br /><b>Como fazer</b></span></button>
    {e.target?.note && <p className="pp-nota">{e.target.note}</p>}
    {vez >= 0 && <Mostrador e={e} i={vez} idx={idx} numero={numeroDe(vez)} total={contam} colunas={colunas} porLado={isPerSide(cfg)}
      onMudar={(i, campo, v) => mudarEx(idx, x => mudarSerie(x, i, campo, v))} onMarcar={onMarcar} onCronometrar={i => cronometrar(idx, i, onMarcar)} />}
    <div className="pp-series">
      <div className="pp-serie cab" aria-hidden="true"><span className="pp-num">Série</span>{colunas.map(c => <span key={c[0]}>{c[1]}</span>)}</div>
      {e.sets.map((s, i) => <Serie key={i} e={e} i={i} idx={idx} numero={numeroDe(i)} colunas={colunas} onMarcar={onMarcar} />)}
    </div>
    <div className="pp-acoes">
      <button onClick={() => mudarEx(idx, x => { x.sets.push(...novaSerie(x)) })}><Icon name="plus" />Série</button>
      <button disabled={e.sets.length < 2 || e.sets[e.sets.length - 1].done} onClick={() => mudarEx(idx, x => { x.sets = removeLastSet(x.sets) })}><Icon name="minus" />Série</button>
      <button onClick={() => abrir(close => <Opcoes idx={idx} close={close} />)}><Icon name="more" />Mais</button>
    </div>
  </>
}

function Resumo({ w, prs, sair }) {
  const f = historico({ workouts: [w] })[0]
  return <div style={{ textAlign: 'center' }}>
    <div className="pp-ok"><Icon name="checkCircle" /></div>
    <h3>Treino salvo</h3>
    <p className="muted">{f.nome}<br />{f.detalhe}</p>
    {prs.length > 0 && <p><b>Recorde de carga:</b> {prs.map(nomeEx).join(', ')}</p>}
    <Button variant="primary" onClick={sair}>Pronto</Button>
  </div>
}

export default function Treino() {
  const nav = useNavigate()
  const A = useStore(s => s.S.active)
  const [aberto, setAberto] = useState(() => { const i = A.entries.findIndex(e => !pronto(e)); return pronto(A.entries[A.cur] || { sets: [] }) || !A.entries[A.cur] ? i : A.cur })
  const abrirEx = i => { setAberto(i); store().update(s => { if (s.active && i >= 0) s.active.cur = i }, true) }
  const feitas = A.entries.reduce((n, e) => n + e.sets.filter(x => x.done).length, 0)
  const total = A.entries.reduce((n, e) => n + e.sets.length, 0)

  const onMarcar = idx => i => {
    if (!marcar(idx, i)) return
    const { entries } = store().S.active
    const prox = [...entries.keys()].map(k => (idx + 1 + k) % entries.length).find(k => !pronto(entries[k]))
    abrirEx(prox ?? -1)
  }
  const salvar = () => {
    finishWorkoutNow({ summary: (w, prs) => abrir(close => <Resumo w={w} prs={prs} sair={close} />, { kind: 'center' }) })
    nav('/home', { replace: true })
  }
  const descartar = () => {
    useUI.getState().stopWork(); useUI.getState().stopRest()
    store().update(s => { s.active = null }); nav('/home', { replace: true })
  }
  const terminar = () => abrir(close => <>
    <h3>{!feitas ? 'Nenhuma série marcada' : feitas < total ? 'Terminar agora?' : 'Terminar treino?'}</h3>
    <p className="muted">{!feitas ? 'Não há o que salvar ainda.' : feitas < total ? `Você marcou ${feitas} de ${total} séries. Só as marcadas são salvas.` : 'Todas as séries estão marcadas.'}</p>
    {feitas > 0 && <><Button variant="primary" onClick={() => { close(); salvar() }}>Salvar treino</Button><div style={{ height: 8 }} /></>}
    <Button onClick={close}>Continuar treinando</Button>
    <div style={{ height: 8 }} />
    <Button variant="ghost" className="danger" onClick={() => { close(); confirmSheet({ title: 'Descartar o treino?', message: 'Nada deste treino será salvo.', confirmText: 'Descartar', danger: true, onConfirm: descartar }) }}>Descartar treino</Button>
  </>)
  const adicionar = () => escolherExercicio(ex => {
    let onde = 0
    store().update(s => {
      const cfg = pickedExerciseConfig(ex.id, undefined, s)
      onde = s.active.entries.length
      s.active.entries.push({ id: ex.id, ...buildSessionEntry(s, ex.id, cfg, null, null) })
    }, true)
    abrirEx(onde)
  })

  return <div className="narrow pp-treino">
    <div className="hdr whdr-bar">
      <button className="iconbtn" data-back="/home" aria-label="Voltar para Hoje" onClick={() => nav('/home')}><Icon name="chevronDown" /></button>
      <div className="pp-cab"><b>{A.name}</b><span className="small muted"><Elapsed start={A.start} pausedAt={A.pausedAt} /> · {feitas} de {total} séries</span></div>
      <Button size="sm" variant="primary" onClick={terminar}>Terminar</Button>
    </div>
    {A.entries.map((e, idx) => <div key={idx + e.id} className={'card pp-ex' + (aberto === idx ? ' aberto' : '') + (pronto(e) ? ' pronto' : '')}>
      <button type="button" className="pp-ex-top" aria-expanded={aberto === idx} onClick={() => abrirEx(aberto === idx ? -1 : idx)}>
        <span className="grow"><span className="tt">{nomeEx(e.id)}</span></span>
        {pronto(e) ? <Icon name="checkCircle" className="pp-certo" /> : <span className="ss">{e.sets.filter(x => x.done).length}/{e.sets.length}</span>}
      </button>
      {aberto === idx && <Aberto e={e} idx={idx} onMarcar={onMarcar(idx)} />}
    </div>)}
    {total > 0 && feitas === total && <><Button variant="primary" onClick={salvar}>Salvar treino</Button><div style={{ height: 8 }} /></>}
    <Button variant="ghost" icon="plus" onClick={adicionar}>Adicionar exercício</Button>
  </div>
}
