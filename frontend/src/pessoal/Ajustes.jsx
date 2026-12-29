import { useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { lastBackup } from '../lib/personal.ts'
import { fmtDate } from '../lib/format.ts'
import { Segmented, Switch } from '../components/ui.jsx'
import { beep, unlock } from '../lib/sound.js'
import { Linha, Voltar } from './comum.jsx'
import { restaurarBackup, salvarBackup } from './backup.js'

export default function Ajustes() {
  const nav = useNavigate()
  const theme = useStore(s => s.S.theme)
  const som = useStore(s => !!s.S.sound)
  const arquivo = useRef(null)
  const ultimo = lastBackup()
  return <div className="narrow">
    <div className="hdr whdr-bar"><Voltar para="/home" titulo="Voltar para Hoje" onClick={() => nav('/home')} /><h1 className="grow">Ajustes</h1></div>
    <h2 className="pp-h">Aparência</h2>
    <Segmented value={theme === 'light' || theme === 'dark' ? theme : 'system'} onChange={v => useStore.getState().update(s => { s.theme = v })}
      options={[{ value: 'light', label: 'Claro' }, { value: 'dark', label: 'Escuro' }, { value: 'system', label: 'Automático' }]} />
    <h2 className="pp-h">Treino</h2>
    <div className="list"><div className="item"><div className="grow"><div className="tt">Som no fim do descanso</div><div className="ss">Desligado, o aviso é só na tela</div></div>
      <Switch checked={som} aria-label="Som no fim do descanso" onChange={v => { useStore.getState().update(s => { s.sound = v }); if (v) { unlock(true); beep(true, 1040, 0.12) } }} /></div></div>
    <h2 className="pp-h">Meus dados</h2>
    <p className="small muted">Tudo fica só neste aparelho. Guarde uma cópia de vez em quando.</p>
    <div className="list">
      <Linha titulo="Salvar backup" sub={ultimo ? `Último: ${fmtDate(ultimo, true)}` : 'Nenhum backup ainda'} icone="download" onClick={salvarBackup} />
      <Linha titulo="Restaurar backup" sub="Troca os dados daqui pelos do arquivo" icone="reset" onClick={() => arquivo.current.click()} />
    </div>
    <input ref={arquivo} type="file" accept=".json,.zip,application/json,application/zip" hidden onChange={e => { restaurarBackup(e.target.files[0]); e.target.value = '' }} />
    <p className="small dim" style={{ marginTop: 28 }}>Baseado no <a href="https://github.com/DuarteSantos8/openGym" target="_blank" rel="noopener">openGym</a>, de Duarte Santos (AGPL-3.0). Animações: Gym visual.</p>
  </div>
}
