// A meta: o boneco que se puxa com o dedo, e o plano que sai dela.
import { useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { confirmSheet } from '../sheets.jsx'
import Icon from '../components/Icon.jsx'
import { Button, NumberField, Stepper } from '../components/ui.jsx'
import Boneco, { caixa, useContornos } from './Boneco.jsx'
import { AREAS, areaDe, avisos, corpoDaMeta, corpoDe, extras, limites, limitesGordura, moldar, montarMeta, mudancas, prender } from './corpo.ts'
import { diasIniciais, metrosDeAgora, montarPlano, NOME_GRUPO, temSemanaAnterior, usarPlano, voltarSemana } from './planoDaMeta.ts'
import { partesDoNome, textoDoPlano } from './dados.ts'
import { nomeEx, Voltar } from './comum.jsx'
import { DIAS } from './Semana.jsx'
import { tique } from './tato.jsx'

export const num = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
export const sinal = n => (n > 0 ? '+' : '−') + num(Math.abs(n))

/** O tipo de corpo e a altura: escolha do Aly, nunca suposta. */
export function EscolherCorpo({ close }) {
  const E = extras(useStore(s => s.S))
  const [tipo, setTipo] = useState(E.bonecoEscolhido ? E.body : null)
  const [altura, setAltura] = useState(E.heightCm || null)
  const salvar = () => {
    if (altura != null && (altura < 120 || altura > 230)) { useUI.getState().toast('Confira a altura, em centímetros'); return }
    useStore.getState().update(s => {
      s.body = tipo; s.bonecoEscolhido = true
      if (altura) s.heightCm = altura; else delete s.heightCm
    })
    close?.()
  }
  return <>
    <h3>O seu boneco</h3>
    <div className="pp-tipos" role="radiogroup" aria-label="Tipo de corpo">
      {[['male', 'Masculino'], ['female', 'Feminino']].map(([k, nome]) => <button key={k} type="button" role="radio" aria-checked={tipo === k} onClick={() => setTipo(k)}>
        <Boneco corpo={corpoDe({ body: k, workouts: [], routines: [], measurements: [], bodyweight: [] })} /><span>{nome}</span></button>)}
    </div>
    <div className="pp-form"><label><span>Altura<small>para as proporções</small></span><span className="pp-un"><NumberField nullable className="input" placeholder="–" value={altura} onChange={setAltura} />cm</span></label></div>
    <Button variant="primary" disabled={!tipo} onClick={salvar}>Pronto</Button>
  </>
}

export function ListaDeMudancas({ itens }) {
  return <dl className="pp-difs">{itens.map(m => <div key={m.key}>
    <dt>{m.nome}</dt><dd>{num(m.de)} <span aria-label="para">→</span> <b>{num(m.para)} {m.unidade}</b><span className="pp-dif">{m.dif ? sinal(m.dif) : 'feito'}</span></dd></div>)}</dl>
}

const ATE = 130   // até que distância, no desenho, o dedo pega uma área
const POR_PX = 0.00125   // 8 px de dedo mudam 1%: se o ponto colasse no dedo, meio centímetro não daria para acertar

export default function Meta() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const agora = useMemo(() => corpoDe(S), [S])
  const contornos = useContornos()
  const guardada = extras(S).metaCorpo
  const [alvo, setAlvo] = useState(() => ({ ...guardada?.alvo }))
  const [gordura, setGordura] = useState(guardada?.gordura)
  const [area, setArea] = useState('braco')
  const svg = useRef(null), gesto = useRef(null)
  const rascunho = { alvo, gordura }
  const corpo = useMemo(() => corpoDaMeta(agora, { alvo, gordura }), [agora, alvo, gordura])
  if (!extras(S).bonecoEscolhido) return <Navigate to="/evolucao" replace />

  const m = moldar(corpo, 'front')
  const pegas = AREAS.flatMap(a => [-1, 1].map(s => { const [d, y] = m.borda(a.key, s); return { key: a.key, s, x: m.cx + s * d, y } }))
  const definir = (key, cm) => setAlvo(a => ({ ...a, [key]: prender(cm, limites(agora, key)) }))

  const apertar = e => {
    if (!contornos || !e.isPrimary || e.button) return
    const r = svg.current.getBoundingClientRect(), [x0, y0, w, h] = caixa(contornos[agora.tipo].front)
    const escala = Math.min(r.width / w, r.height / h)
    const x = (e.clientX - r.left - (r.width - w * escala) / 2) / escala + x0, y = (e.clientY - r.top - (r.height - h * escala) / 2) / escala + y0
    const perto = pegas.map(p => ({ ...p, dist: Math.hypot(p.x - x, p.y - y) })).sort((a, b) => a.dist - b.dist)[0]
    if (perto.dist > ATE) return
    setArea(perto.key)
    gesto.current = { key: perto.key, s: perto.s, x: e.clientX, cm: corpo.cm[perto.key], ultimo: corpo.cm[perto.key] }
    svg.current.setPointerCapture(e.pointerId)
  }
  const andar = e => {
    const g = gesto.current
    if (!g) return
    const cm = prender(g.cm * (1 + (e.clientX - g.x) * g.s * POR_PX), limites(agora, g.key))
    if (cm === g.ultimo) return
    g.ultimo = cm; tique(); definir(g.key, cm)
  }
  const largar = () => { gesto.current = null }

  const meta = montarMeta(agora, alvo, gordura)
  const itens = mudancas(agora, meta || { alvo: {} })
  const alertas = avisos(agora, meta || { alvo: {} })
  const [min, max] = limites(agora, area), [gMin, gMax] = limitesGordura(agora)
  const def = areaDe(area)
  const salvar = () => {
    useStore.getState().update(s => { s.metaCorpo = meta })
    nav('/evolucao/plano', { replace: true })
  }
  const apagar = () => confirmSheet({ title: 'Apagar a meta?', message: 'A sua semana e as suas fichas não mudam.', confirmText: 'Apagar', danger: true,
    onConfirm: () => { useStore.getState().update(s => { s.metaCorpo = null }); nav('/evolucao', { replace: true }) } })

  return <div className="narrow">
    <div className="hdr whdr-bar"><Voltar para="/evolucao" titulo="Voltar para Evolução" onClick={() => nav('/evolucao')} /><h1>Minha meta</h1></div>
    <p className="muted pp-dica">Puxe um ponto do boneco para o lado. O contorno em volta é você agora.</p>

    <div className="card pp-editor">
      <Boneco svgRef={svg} corpo={corpo} sombra={agora} className="grande" onPointerDown={apertar} onPointerMove={andar} onPointerUp={largar} onPointerCancel={largar}>
        {pegas.map(p => <circle key={p.key + p.s} className={'pp-ponto' + (p.key === area ? ' on' : '')} cx={p.x} cy={p.y} r={p.key === area ? 21 : 13} />)}
      </Boneco>
      <div className="pp-areas" role="group" aria-label="Área do corpo">{AREAS.map(a => <button key={a.key} type="button" aria-pressed={a.key === area} onClick={() => setArea(a.key)}>{a.nome}</button>)}</div>
      <div className="pp-form">
        <div><span>{def.nome}<small>Agora {num(agora.cm[area])} cm{agora.medidas.has(area) ? '' : ', estimado'}</small></span>
          <Stepper value={corpo.cm[area]} min={min} max={max} step={0.5} onChange={v => definir(area, v)} ariaLabel={`${def.nome}, meta em centímetros`} /></div>
        <div><span>Gordura<small>Agora {num(agora.gordura)}%{agora.gorduraMedida ? '' : ', estimado'}</small></span>
          <Stepper value={corpo.gordura} min={gMin} max={gMax} step={0.5} onChange={setGordura} ariaLabel="Gordura, meta em porcentagem" /></div>
      </div>
    </div>

    {itens.length > 0 && <><h2 className="pp-h">Agora e meta</h2><div className="card"><ListaDeMudancas itens={itens} /></div></>}
    {alertas.length > 0 && <div className="card pp-avisos" role="status"><b>Antes de seguir</b>{alertas.map(a => <p key={a}>{a}</p>)}</div>}
    {agora.medidas.size < AREAS.length && <p className="small muted">As áreas estimadas saem do seu peso, altura e gordura. Meça para a meta ficar certa.</p>}
    <div style={{ height: 14 }} />
    <Button variant="primary" disabled={!meta} onClick={salvar}>Salvar e montar o plano</Button>
    {itens.length > 0 && <><div style={{ height: 8 }} /><Button variant="ghost" onClick={() => { setAlvo({}); setGordura(undefined) }}>Voltar ao corpo de agora</Button></>}
    {guardada && <Button variant="ghost" icon="trash" onClick={apagar}>Apagar meta</Button>}
  </div>
}

const ORDEM = [1, 2, 3, 4, 5, 6, 0]
function Escolha({ nome, dias, onChange }) {
  return <div className="pp-dias"><span>{nome}</span><div role="group" aria-label={'Dias de ' + nome.toLowerCase()}>{ORDEM.map(d =>
    <button key={d} type="button" aria-pressed={dias.includes(d)} aria-label={DIAS[d]} onClick={() => onChange(dias.includes(d) ? dias.filter(x => x !== d) : [...dias, d])}>{DIAS[d][0]}</button>)}</div></div>
}

/** O plano da meta, para revisar antes de entrar na semana. */
export function PlanoDaMeta() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const agora = useMemo(() => corpoDe(S), [S])
  const meta = extras(S).metaCorpo
  const [dias, setDias] = useState(() => diasIniciais(S))
  const [metros, setMetros] = useState(() => Math.max(400, Math.round(metrosDeAgora(S) / 50) * 50))
  const [aberta, setAberta] = useState(null)
  const plano = useMemo(() => meta && montarPlano(agora, meta, dias, metros), [agora, meta, dias, metros])
  if (!plano) return <Navigate to="/evolucao" replace />

  const usar = () => confirmSheet({
    title: 'Usar este plano?', confirmText: 'Usar',
    message: 'Ele entra no lugar da sua semana atual, dos dias de aula e das fichas de um plano da meta anterior. As suas outras fichas e o histórico ficam guardados, e dá para voltar à semana de antes.',
    onConfirm: () => { useStore.getState().update(s => usarPlano(s, plano)); useUI.getState().toast('Plano na sua semana'); nav('/plan', { replace: true }) },
  })
  const voltar = () => confirmSheet({ title: 'Voltar à semana de antes?', message: 'A semana volta a ser a que você tinha antes do plano da meta. As fichas do plano continuam em Minhas fichas.', confirmText: 'Voltar',
    onConfirm: () => { useStore.getState().update(voltarSemana); useUI.getState().toast('Semana de antes de volta'); nav('/plan', { replace: true }) } })
  const lista = plano.focos.map(g => NOME_GRUPO[g])

  return <div className="narrow">
    <div className="hdr whdr-bar"><Voltar para="/evolucao" titulo="Voltar para Evolução" onClick={() => nav('/evolucao')} /><h1>Plano da meta</h1></div>
    <p className="muted">{lista.length ? `Mais séries para ${lista.join(', ').replace(/, ([^,]*)$/, ' e $1')}.` : 'Treino equilibrado, para manter o músculo.'}
      {plano.secar && ' A natação entra em ritmo mais forte, para gastar mais energia.'}</p>

    <h2 className="pp-h">Seus dias</h2>
    <div className="card">
      <Escolha nome="Musculação" dias={dias.musculacao} onChange={musculacao => setDias(d => ({ ...d, musculacao }))} />
      <Escolha nome="Pilates" dias={dias.pilates} onChange={pilates => setDias(d => ({ ...d, pilates }))} />
      <Escolha nome="Natação" dias={dias.natacao} onChange={natacao => setDias(d => ({ ...d, natacao }))} />
      {dias.natacao.length > 0 && <div className="pp-form" style={{ marginBottom: 0 }}><div><span>Quanto você nada<small>metros por aula, hoje</small></span>
        <Stepper value={metros} min={400} max={5000} step={50} decimal={false} onChange={setMetros} ariaLabel="Metros por aula" /></div></div>}
    </div>

    <h2 className="pp-h">A semana</h2>
    <div className="list">{ORDEM.map(d => {
      const f = plano.fichas.find(x => x.id === plano.semana[d])
      const aulas = [plano.dias.pilates.includes(d) && 'Pilates', plano.dias.natacao.includes(d) && 'Natação'].filter(Boolean)
      const on = aberta === d && f
      return <div key={d} className="pp-dia">
        <button type="button" className="item pp-linha" disabled={!f} aria-expanded={f ? !!on : undefined} onClick={() => setAberta(on ? null : d)}>
          <span className="grow"><span className="tt">{DIAS[d]}</span><span className="ss">{[f && partesDoNome(f.name)[0], ...aulas].filter(Boolean).join(' + ') || 'Descanso'}</span></span>
          {f && <Icon name={on ? 'chevronUp' : 'chevronDown'} className="chev" />}
        </button>
        {on && <ul className="pp-exs">{f.ex.map(e => <li key={e.id}><span>{nomeEx(e.id)}</span><b>{textoDoPlano(e.mode === 'cardio' ? { min: e.min } : e)}</b></li>)}</ul>}
      </div>
    })}</div>

    {(plano.dias.natacao.length > 0 || plano.dias.pilates.length > 0) && <>
      <h2 className="pp-h">Cronograma de 4 semanas</h2>
      <div className="card pp-crono">
        <p><b>Musculação:</b> quando fizer o máximo de repetições em todas as séries, suba a carga.</p>
        {plano.dias.pilates.length > 0 && <p><b>Pilates, com aparelho:</b> {plano.pilates}. Leve esse foco para o instrutor.</p>}
        {plano.dias.natacao.length > 0 && <><p><b>Natação, por aula:</b></p><ol>{plano.nado.map(n => <li key={n.semana}><b>Semana {n.semana}: {num(n.metros)} m</b><span>{n.texto}</span></li>)}</ol></>}
        <p>No fim da quarta semana, tire as medidas de novo e compare com a meta.</p>
      </div></>}

    <p className="small muted">É um ponto de partida por regras gerais de treino, sem promessa de resultado nem de prazo. Se tiver dor, lesão ou condição de saúde, fale antes com um profissional.</p>
    <Button variant="primary" disabled={!dias.musculacao.length} onClick={usar}>Usar este plano</Button>
    <div style={{ height: 8 }} />
    <Button variant="ghost" onClick={() => nav('/evolucao/meta')}>Mudar a meta</Button>
    {temSemanaAnterior(S) && <Button variant="ghost" onClick={voltar}>Voltar à semana de antes</Button>}
  </div>
}
