import { useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { lastBackup } from '../lib/personal.ts'
import { fmtDate } from '../lib/format.ts'
import { Segmented } from '../components/ui.jsx'
import { Linha, Voltar } from './comum.jsx'
import { restaurarBackup, salvarBackup } from './backup.js'

export default function Ajustes() {
  const nav = useNavigate()
  const theme = useStore(s => s.S.theme)
  const arquivo = useRef(null)
  const ultimo = lastBackup()
  return <div className="narrow">
    <div className="hdr whdr-bar"><Voltar para="/home" titulo="Voltar para Hoje" onClick={() => nav('/home')} /><h1 className="grow">Ajustes</h1></div>
    <h2 className="pp-h">Aparência</h2>
    <Segmented value={theme === 'light' || theme === 'dark' ? theme : 'system'} onChange={v => useStore.getState().update(s => { s.theme = v })}
      options={[{ value: 'light', label: 'Claro' }, { value: 'dark', label: 'Escuro' }, { value: 'system', label: 'Automático' }]} />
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
