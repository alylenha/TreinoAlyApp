import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { confirmSheet } from '../sheets.jsx'
import { exOr } from '../lib/exercises.ts'
import { exerciseNameText, fmtDate } from '../lib/format.ts'
import { instrFor, useLang } from '../lib/i18n.js'
import Media from '../components/Media.jsx'
import Icon from '../components/Icon.jsx'
import { Button } from '../components/ui.jsx'
import { textoDasSeries } from './dados.ts'
import { abrirAula } from './Aula.jsx'

export const nomeEx = id => exerciseNameText(exOr(id))
export const abrir = (render, opts) => useUI.getState().openSheet(render, opts)

/** Uma linha de lista que se toca. */
export function Linha({ titulo, sub, valor, onClick, icone = 'chevronRight', antes }) {
  return <button type="button" className="item pp-linha" onClick={onClick}>
    {antes}
    <span className="grow"><span className="tt">{titulo}</span>{sub && <span className="ss">{sub}</span>}</span>
    {valor && <span className="pp-valor">{valor}</span>}
    {icone && <Icon name={icone} className="chev" />}
  </button>
}

export function Voltar({ para, onClick, titulo }) {
  return <button className="iconbtn" data-back={para} onClick={onClick} aria-label={titulo}><Icon name="chevronLeft" /></button>
}

/** Como fazer o exercício: a animação e os passos. */
function ComoFazer({ id }) {
  useLang()
  const ex = exOr(id)
  const passos = instrFor(ex)
  return <>
    <h3>{nomeEx(id)}</h3>
    <Media ex={ex} />
    {passos.length > 0 && <ol className="steps-list">{passos.map((p, i) => <li key={i}>{p}</li>)}</ol>}
  </>
}
export const comoFazer = id => abrir(() => <ComoFazer id={id} />)

/** Um treino salvo: o que foi feito, e apagar. */
function TreinoFeito({ w, detalhe, close }) {
  const unidade = useStore(s => s.S.unit)
  const apagar = () => confirmSheet({
    title: 'Apagar este treino?', message: 'Ele sai do histórico e não volta.', confirmText: 'Apagar', danger: true,
    onConfirm: () => { useStore.getState().update(s => { s.workouts = s.workouts.filter(x => x.id !== w.id) }); close() },
  })
  return <>
    <h3>{w.name || 'Treino livre'}</h3>
    <p className="small muted">{fmtDate(w.d, true)} · {detalhe}</p>
    <div className="list">{w.entries.map((e, i) => <div key={i} className="item"><div className="grow">
      <div className="tt">{nomeEx(e.id)}</div><div className="ss">{textoDasSeries(e.sets, unidade)}</div></div></div>)}</div>
    <div style={{ height: 16 }} />
    <Button variant="ghost" icon="trash" onClick={apagar}>Apagar treino</Button>
  </>
}

export function abrirFeito(f) {
  if (f.tipo === 'treino') abrir(close => <TreinoFeito w={f.w} detalhe={f.detalhe} close={close} />)
  else abrirAula(f.sport === 'swim' ? 'natacao' : f.nome === 'Pilates' ? 'pilates' : 'outra', f.id)
}

