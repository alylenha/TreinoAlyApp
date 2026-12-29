import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { todayISO } from '../lib/format.ts'
import { backupDone, handOver } from '../lib/personal.ts'
import { referencedFiles } from '../lib/media-refs.js'
import { confirmBackupImport } from '../components/backup-restore.js'

const toast = m => useUI.getState().toast(m)

/** Salva tudo num arquivo; com fotos ou vídeos guardados, um .zip que os leva junto. */
export async function salvarBackup() {
  const { S } = useStore.getState()
  const nome = 'treino-backup-' + todayISO()
  try {
    if (referencedFiles(S).length) {
      const { exportBackupZip } = await import('../lib/backup-media.js')
      const out = await exportBackupZip(S, { fetchOne: null })
      if (!await handOver(out.blob, nome + '.zip')) return false
      backupDone()
      toast(out.missing ? 'Backup salvo, mas faltaram fotos ou vídeos' : 'Backup salvo')
      return true
    }
    if (!await handOver(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }), nome + '.json')) return false
    backupDone(); toast('Backup salvo')
    return true
  } catch { toast('Não consegui salvar o backup'); return false }
}

export async function restaurarBackup(file) {
  if (!file) return
  const m = await import('../lib/backup-media.js')
  try { await confirmBackupImport(await m.readBackupFile(file)) } catch (e) { toast(m.backupImportError(e)) }
}
