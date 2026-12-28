import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CardHead from './CardHead.jsx'
import { Button } from './ui.jsx'
import { backupDue, snoozeBackup } from '../lib/personal.ts'

/* Início, só na versão pessoal: os dados moram num aparelho só, então o app cobra um backup de
   tempos em tempos (lib/personal.ts). Os textos são em português direto: esta versão só tem um idioma. */
export default function BackupReminder({ S }) {
  const nav = useNavigate()
  const [hidden, setHidden] = useState(false)
  const days = hidden ? null : backupDue(S)
  if (days == null) return null
  return <div className="card" data-backup-reminder>
    <CardHead icon="share" tint="var(--blue)" title="Hora do backup"
      sub={`Seus dados estão só neste aparelho, há ${days} dias sem cópia.`} />
    <Button variant="primary" onClick={() => nav('/settings/data')}>Exportar backup</Button>
    <div style={{ height: 8 }} />
    <Button onClick={() => { snoozeBackup(); setHidden(true) }}>Lembrar em 3 dias</Button>
  </div>
}
