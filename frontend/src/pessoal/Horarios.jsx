// Os dias e horários de musculação, pilates e natação, e o botão que leva tudo para a agenda Google.
import { useEffect } from 'react'
import { useStore } from '../store/useStore.js'
import { Button, Stepper, Switch } from '../components/ui.jsx'
import { assinatura, diasDe, eventosDa, horaEm, horarioDe, marcarDia, mudarHora, mudarHoraDoDia, mudarMinutos, resumo, TIPOS } from './agenda.ts'
import { atualizarAgenda, CLIENTE, ligacao, temAcesso } from './google.js'
import { abrir, Linha, nomeEx } from './comum.jsx'
import { DIAS } from './Semana.jsx'

const mudar = (fn, ...a) => useStore.getState().update(s => { fn(s, ...a) })

function Hora({ value, onChange, label }) {
  return <input type="time" className="timef" value={value} aria-label={label} onChange={e => e.target.value && onChange(e.target.value)} />
}

function Editar({ tipo, nome, ordem, close }) {
  const S = useStore(s => s.S)
  const h = horarioDe(S, tipo), com = diasDe(S, tipo), treino = tipo === 'treino'
  return <>
    <h3>{nome}</h3>
    <div className="pp-form pp-horas">
      <div><span>Horário</span><Hora value={h.hora} label={`Horário de ${nome}`} onChange={v => mudar(mudarHora, tipo, v)} /></div>
      <div><span>Minutos</span><Stepper value={h.min} min={15} max={300} step={5} decimal={false} onChange={v => mudar(mudarMinutos, tipo, v)} ariaLabel="Minutos" /></div>
    </div>
    <p className="small muted">{treino ? 'Os dias vêm das fichas da sua semana. Mude a hora de um dia, se for diferente.' : 'Marque os dias. Mude a hora de um dia, se for diferente.'}</p>
    <div className="list">{ordem.filter(d => !treino || com.includes(d)).map(d => <div key={d} className="item">
      <div className="grow"><div className="tt">{DIAS[d]}</div></div>
      {com.includes(d) && <Hora value={horaEm(S, tipo, d)} label={`${nome}, hora de ${DIAS[d].toLowerCase()}`} onChange={v => mudar(mudarHoraDoDia, tipo, d, v)} />}
      {!treino && <Switch checked={com.includes(d)} aria-label={`${nome} em ${DIAS[d].toLowerCase()}`} onChange={v => mudar(marcarDia, tipo, d, v)} />}
    </div>)}</div>
    <div style={{ height: 14 }} />
    <Button variant="primary" onClick={close}>Pronto</Button>
  </>
}

function Conectada({ close }) {
  const { email } = ligacao(useStore(s => s.S))
  return <>
    <h3>Agenda Google</h3>
    <p className="small muted">Os treinos ficam na agenda "Treinos" de {email}. O app não vê nem muda as suas outras agendas.</p>
    <Button variant="primary" onClick={() => { close(); atualizarAgenda(nomeEx) }}>Atualizar agenda</Button>
    {temAcesso() && <><div style={{ height: 8 }} />
      <Button variant="ghost" icon="trash" onClick={() => { close(); atualizarAgenda(nomeEx, { tirar: true }) }}>Tirar os próximos treinos</Button></>}
  </>
}

function Agenda() {
  const S = useStore(s => s.S)
  const { ligado, feito } = ligacao(S)
  const evs = eventosDa(S, nomeEx), agora = assinatura(evs)
  const emDia = ligado && feito === agora
  // Com o acesso ainda valendo, a mudança vai sozinha, um pouco depois da última.
  useEffect(() => {
    if (!ligado || emDia || !temAcesso()) return
    const t = setTimeout(() => atualizarAgenda(nomeEx, { quieto: true }), 4000)
    return () => clearTimeout(t)
  }, [ligado, emDia, agora])
  if (!CLIENTE) return null
  if (emDia) return <div className="list" style={{ marginTop: 10 }}><Linha titulo="Agenda Google" sub="Em dia com o app" onClick={() => abrir(close => <Conectada close={close} />)} /></div>
  if (!ligado && !evs.length) return null
  return <div style={{ marginTop: 12 }}>
    <Button variant="primary" icon="calendar" onClick={() => atualizarAgenda(nomeEx)}>{ligado ? 'Atualizar agenda' : 'Levar para a agenda Google'}</Button>
    <p className="small muted" style={{ marginTop: 8 }}>{ligado ? 'Você mudou o plano ou os horários depois da última atualização.' : 'Entre com a sua conta pessoal. Os treinos vão para uma agenda só deles.'}</p>
  </div>
}

export default function Horarios({ ordem }) {
  const S = useStore(s => s.S)
  return <>
    <h2 className="pp-h">Horários</h2>
    <div className="list">{TIPOS.map(({ tipo, nome }) => <Linha key={tipo} titulo={nome} sub={resumo(S, tipo, ordem)}
      onClick={() => abrir(close => <Editar tipo={tipo} nome={nome} ordem={ordem} close={close} />)} />)}</div>
    <Agenda />
  </>
}
