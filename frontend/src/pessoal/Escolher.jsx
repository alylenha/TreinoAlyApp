import { useDeferredValue, useMemo, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { BODYPARTS, EXIDX, allExercises, everydayScore, searchExercises } from '../lib/exercises.ts'
import { MUSCLE_NAME } from '../lib/muscles.ts'
import { t, useLang } from '../lib/i18n.js'
import { Thumb } from '../components/Media.jsx'
import { SearchField } from '../components/ui.jsx'
import { abrir, nomeEx } from './comum.jsx'

const MAX = 40
const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1)

/* `troca`: o exercício que sai. A lista abre no mesmo músculo, com os reservas da ficha na frente. */
function Escolher({ onEscolher, troca, reservas = [], close }) {
  const S = useStore(s => s.S)
  useLang()
  const [q, setQ] = useState('')
  const [parte, setParte] = useState(troca ? 'igual' : '')
  const busca = useDeferredValue(q.trim())
  const alvo = troca && EXIDX[troca]?.tg
  const lista = useMemo(() => {
    const usados = new Set([...S.routines.flatMap(r => r.ex), ...S.workouts.flatMap(w => w.entries)].map(e => e.id))
    const base = allExercises(S).filter(e => e.id !== troca && (busca || !parte || (parte === 'igual' ? e.tg === alvo : parte === 'pilates' ? e.cat === 'pilates' : e.bp === parte)))
    if (busca) return searchExercises(base, busca).slice(0, MAX)
    const nota = e => (reservas.includes(e.id) ? 1000 : 0) + (usados.has(e.id) ? 100 : 0) + everydayScore(e)
    return base.map(e => [nota(e), e]).sort((a, b) => b[0] - a[0]).slice(0, MAX).map(x => x[1])
  }, [S.routines, S.workouts, S.customEx, busca, parte]) // eslint-disable-line react-hooks/exhaustive-deps
  const chip = (id, nome) => <button key={id} className={'chip nocap' + (parte === id && !busca ? ' on' : '')} onClick={() => { setQ(''); setParte(id) }}>{nome}</button>
  return <>
    <h3>{troca ? 'Trocar por' : 'Adicionar exercício'}</h3>
    <div className="picker-search"><SearchField value={q} onChange={e => setQ(e.target.value)} onClear={() => setQ('')} placeholder="Buscar exercício" aria-label="Buscar exercício" /></div>
    <div className="chips" style={{ margin: '10px 0' }}>
      {troca && chip('igual', 'Mesmo músculo')}
      {chip('', 'Todos')}
      {BODYPARTS.map(b => chip(b, maiuscula(t(b))))}
      {chip('pilates', 'Pilates')}
    </div>
    <div className="list">
      {lista.map(e => <button key={e.id} type="button" className="item pp-linha" data-ex={e.id} onClick={() => { close(); onEscolher(e) }}>
        <Thumb ex={e} /><span className="grow"><span className="tt">{nomeEx(e.id)}</span>
          <span className="ss">{[reservas.includes(e.id) ? 'Reserva da ficha' : '', maiuscula(t(MUSCLE_NAME[e.tg] || e.tg || e.bp)), maiuscula(t(e.eq || ''))].filter(Boolean).join(' · ')}</span></span>
      </button>)}
      {!lista.length && <div className="empty">Nada encontrado.</div>}
    </div>
    {lista.length === MAX && <p className="small dim" style={{ textAlign: 'center' }}>Para ver outros, busque pelo nome.</p>}
  </>
}
export const escolherExercicio = (onEscolher, opts = {}) => abrir(close => <Escolher onEscolher={onEscolher} {...opts} close={close} />)
