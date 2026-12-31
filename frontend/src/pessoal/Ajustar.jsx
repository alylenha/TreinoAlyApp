// Cada medida à mão: o corpo de agora e o da meta, uma linha por medida, com o boneco mudando em cima.
import { useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { confirmSheet } from '../sheets.jsx'
import { todayISO } from '../lib/format.ts'
import { Button, Segmented, Stepper } from '../components/ui.jsx'
import Boneco from './Boneco.jsx'
import { AREAS, avisos, comMedidas, corpoDaMeta, corpoDe, extras, foraDaFaixa, limites, limitesGordura, montarMeta, valorDe } from './corpo.ts'
import { CAMPOS, gravarMedidas, medidasDoDia, pontosDe } from './dados.ts'
import { Voltar } from './comum.jsx'
import { num, sinal } from './Meta.jsx'

const ABAS = [{ value: 'agora', label: 'Agora' }, { value: 'meta', label: 'Meta' }]
const semVazios = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null))
const DA_META = [...AREAS.map(a => ({ key: a.key, nome: a.nome, unidade: 'cm' })), { key: 'gordura', nome: 'Gordura', unidade: '%' }]

/** Um campo apagado e deixado vazio volta ao valor que tinha, em vez de ir para o mínimo. */
function Medida({ nome, sub, unidade, valor, rascunho, onChange, onVazio, ...faixa }) {
  return <div onBlur={() => { if (rascunho === null) onVazio() }}><span>{nome}<small>{sub}</small></span>
    <Stepper nullable placeholder="–" value={rascunho === undefined ? valor : rascunho} step={0.5} unit={unidade} onChange={onChange} {...faixa} /></div>
}

export default function Ajustar() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const [aba, setAba] = useState('agora')
  const [medi, setMedi] = useState({})     // só o que foi mexido no corpo de agora
  const [quero, setQuero] = useState({})   // só o que foi mexido na meta
  const guardada = extras(S).metaCorpo
  const novas = semVazios(medi), alvos = semVazios(quero)
  const agora = useMemo(() => corpoDe(comMedidas(S, semVazios(medi))), [S, medi])
  if (!extras(S).bonecoEscolhido) return <Navigate to="/evolucao" replace />

  const faixaDe = key => (key === 'gordura' ? limitesGordura(agora) : limites(agora, key))
  const preso = Object.fromEntries(Object.entries(alvos).map(([k, v]) => { const [a, b] = faixaDe(k); return [k, Math.min(b, Math.max(a, v))] }))
  const { gordura = guardada?.gordura, ...areas } = preso
  const alvo = { ...guardada?.alvo, ...areas }
  const corpoMeta = corpoDaMeta(agora, { alvo, gordura })
  const mexeuAgora = Object.keys(novas).length > 0, mexeuMeta = Object.keys(alvos).length > 0
  const mexeu = mexeuAgora || mexeuMeta
  const alertas = mexeuMeta ? avisos(agora, montarMeta(agora, alvo, gordura) || { alvo: {} }) : []

  const salvar = () => {
    const errada = CAMPOS.find(c => novas[c.key] != null && foraDaFaixa(c.key, novas[c.key]))
    if (errada) { setAba('agora'); useUI.getState().toast(`Confira ${errada.nome}: ${num(novas[errada.key])} ${errada.unidade}`); return }
    const d = todayISO()
    useStore.getState().update(s => {
      if (mexeuAgora) gravarMedidas(s, d, { ...medidasDoDia(s, d), ...novas })
      if (mexeuMeta) s.metaCorpo = montarMeta(agora, alvo, gordura)
    })
    useUI.getState().toast(mexeuAgora && mexeuMeta ? 'Medidas e meta salvas' : mexeuMeta ? 'Meta salva' : 'Medidas salvas')
    nav('/evolucao', { replace: true })
  }
  const sair = () => (mexeu ? confirmSheet({ title: 'Sair sem salvar?', message: 'O que você mudou aqui se perde.', confirmText: 'Sair', danger: true, onConfirm: () => nav('/evolucao') }) : nav('/evolucao'))
  const trocar = (set, key) => ({ onChange: v => set(a => ({ ...a, [key]: v })), onVazio: () => set(({ [key]: _, ...resto }) => resto) })

  return <div className="narrow">
    <div className="hdr whdr-bar"><Voltar para="/evolucao" titulo="Voltar para Evolução" onClick={sair} /><h1>Ajustar medidas</h1></div>
    <div className="pp-medir">
      <div className="pp-lado-a-lado">
        <figure><figcaption>Agora</figcaption><Boneco corpo={agora} rotulo="Seu corpo agora" /></figure>
        <figure className="meta"><figcaption>Meta</figcaption><Boneco corpo={corpoMeta} sombra={agora} rotulo="Seu corpo na meta" /></figure>
      </div>
      <div className="pp-medir-b"><Segmented options={ABAS} value={aba} onChange={setAba} /><Button variant="primary" disabled={!mexeu} onClick={salvar}>Salvar</Button></div>
    </div>
    <p className="small muted">{aba === 'agora' ? 'Toque no número para digitar, ou use − e +. O que você mudar fica registrado hoje.' : 'Toque no número para digitar, ou use − e +. Cada meta vai até 20% de diferença.'}</p>

    {aba === 'agora' ? <div className="card pp-form pp-medidas">{CAMPOS.map(c => {
      const tem = medi[c.key] != null || pontosDe(S, c.key).length > 0
      return <Medida key={c.key} nome={c.nome} unidade={c.unidade} ariaLabel={`${c.nome}, agora`} valor={valorDe(agora, c.key)} rascunho={medi[c.key]}
        sub={medi[c.key] != null ? 'Mudou agora' : tem ? null : valorDe(agora, c.key) == null ? 'Sem registro' : 'Estimado'} {...trocar(setMedi, c.key)} />
    })}</div>
      : <div className="card pp-form pp-medidas">{DA_META.map(c => {
        const de = valorDe(agora, c.key), para = c.key === 'gordura' ? corpoMeta.gordura : corpoMeta.cm[c.key]
        const [min, max] = faixaDe(c.key), dif = Math.round((para - de) * 10) / 10
        return <Medida key={c.key} nome={c.nome} unidade={c.unidade} ariaLabel={`${c.nome}, meta`} valor={para} rascunho={quero[c.key]} min={min} max={max}
          sub={<>Agora {num(de)}{dif !== 0 && <b> ({sinal(dif)})</b>}</>} {...trocar(setQuero, c.key)} />
      })}</div>}

    {aba === 'meta' && alertas.length > 0 && <div className="card pp-avisos" role="status"><b>Antes de seguir</b>{alertas.map(a => <p key={a}>{a}</p>)}</div>}
  </div>
}
