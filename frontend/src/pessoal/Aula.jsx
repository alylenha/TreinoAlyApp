import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { activitiesOf, withActivity } from '../lib/activities.js'
import { todayISO, uid } from '../lib/format.ts'
import DateField from '../components/DateField.jsx'
import { Button, Stepper } from '../components/ui.jsx'

export const PISCINA = 25   // metros
// O openGym não tem pilates entre os esportes: vai como yoga, que cansa os mesmos músculos, com o nome certo.
const TIPOS = { pilates: { nome: 'Pilates', sport: 'yoga', title: 'Pilates', min: 60 }, natacao: { nome: 'Natação', sport: 'swim', min: 45 } }

function Aula({ tipo, id, close }) {
  const S = useStore(s => s.S)
  const antes = id ? activitiesOf(S).find(a => a.id === id) : null
  const def = TIPOS[tipo] || { nome: antes?.title || 'Atividade', sport: antes?.sport || 'other', min: 60 }
  const [d, setD] = useState(antes?.d || todayISO())
  const [min, setMin] = useState(antes?.min || def.min)
  const [metros, setMetros] = useState(antes?.km ? Math.round(antes.km * 1000) : 0)
  const [nota, setNota] = useState(antes?.note || '')
  const gravar = valor => {
    useStore.getState().update(s => { s.activities = withActivity(s.activities, id || 'm' + uid(), valor) })
    close()
    useUI.getState().toast(valor ? `${def.nome}: salvo` : 'Apagado')
  }
  const salvar = () => {
    const { km: _km, ...resto } = antes || {}
    gravar({ ...resto, d, sport: def.sport, ...(def.title ? { title: def.title } : {}), min, note: nota.trim(), src: antes?.src || 'manual',
      ...(tipo === 'natacao' ? (metros > 0 ? { km: metros / 1000 } : {}) : antes?.km ? { km: antes.km } : {}) })
  }
  return <>
    <h3>{def.nome}</h3>
    <div className="pp-form">
      <div><span>Dia</span><DateField value={d} max={todayISO()} onChange={setD} label="Dia" /></div>
      <div><span>Minutos</span><Stepper value={min} min={5} max={600} step={5} decimal={false} onChange={setMin} ariaLabel="Minutos" /></div>
      {tipo === 'natacao' && <div><span>Metros<small>{metros > 0 ? `${Math.round(metros / PISCINA * 10) / 10} piscinas de ${PISCINA} m`.replace('.', ',') : 'opcional'}</small></span>
        <Stepper value={metros} min={0} max={20000} step={PISCINA} decimal={false} onChange={setMetros} ariaLabel="Metros" /></div>}
    </div>
    <textarea className="input" rows={2} maxLength={2000} value={nota} placeholder="Anotação (opcional)" aria-label="Anotação" onChange={e => setNota(e.target.value)} />
    <div style={{ height: 14 }} />
    <Button variant="primary" disabled={d > todayISO()} onClick={salvar}>Salvar</Button>
    {antes && <><div style={{ height: 8 }} /><Button variant="ghost" icon="trash" onClick={() => gravar(null)}>Apagar</Button></>}
  </>
}
export const abrirAula = (tipo, id = null) => useUI.getState().openSheet(close => <Aula tipo={tipo} id={id} close={close} />)
