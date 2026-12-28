// Versão pessoal (VITE_PERSONAL=1): o openGym de uma pessoa só, em português, sem conta e sem
// servidor. Tudo fica neste aparelho, como no modo convidado.
//
// Fica atrás de uma constante de build, como DEMO e MOBILE: sem ela o app continua igual ao
// openGym original, os testes dele continuam valendo e dá para trazer versões novas.
import { todayISO } from './format.ts'

export const PERSONAL = import.meta.env!.VITE_PERSONAL === '1'

/** Módulos desligados num perfil novo. Desligar só esconde: Ajustes → Módulos liga de volta. */
export const PERSONAL_OFF = ['coach', 'community', 'integrations', 'checkin', 'seasonal', 'videos', 'watch', 'health']

type State = Record<string, unknown>

/** O que um perfil novo desta versão já traz escolhido. */
export function personalDefaults<T extends State>(s: T): T {
  return Object.assign(s, {
    lang: 'pt-BR',
    langAuto: false,
    enParens: { 'pt-BR': false },
    modules: Object.fromEntries(PERSONAL_OFF.map(id => [id, false])),
    // "Só neste navegador" é o normal aqui, não um aviso para repetir em toda tela.
    connLocal: false,
    // O visual de personal.css: claro, com um laranja só.
    theme: 'light',
    accent: 'custom',
    accentCustom: '#ff6b00',
  })
}

/** Cor da barra do sistema: o --bg de personal.css em cada tema. */
export const PERSONAL_BG: Record<string, string> = { light: '#f6f5f1', dark: '#0b0b0b' }

/** Como o app chama o dono. */
export const OWNER = 'Aly'
export function greeting(hour = new Date().getHours()): string {
  return hour >= 5 && hour < 12 ? 'Bom dia' : hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite'
}

const ROUTINE_NAMES: [RegExp, string][] = [
  [/^Push Day$/, 'Empurrar'], [/^Pull Day$/, 'Puxar'], [/^Leg Day$/, 'Pernas'],
  [/^Upper /, 'Superior '], [/^Lower /, 'Inferior '], [/^Full Body /, 'Full body '],
  [/^Bodyweight /, 'Peso do corpo '], [/^Dumbbells /, 'Halteres '], [/^Bands /, 'Elásticos '], [/^Hotel room$/, 'Quarto de hotel'],
]
/** Os planos prontos viram fichas comuns, com nome em inglês no original. */
export function routineName(name: string): string {
  const hit = ROUTINE_NAMES.find(([re]) => re.test(name))
  return hit ? name.replace(hit[0], hit[1]) : name
}

/** A resposta de /api/config que não existe aqui: ninguém entra, ninguém sincroniza. */
export const PERSONAL_CONFIG = { allow_guest: true, signed_in: false }

/**
 * Pede ao navegador que não apague os dados quando faltar espaço. O iPhone decide sozinho, e
 * costuma aceitar quando o app está na Tela de Início; não substitui o backup.
 */
export async function askPersistentStorage(storage: StorageManager | undefined = globalThis.navigator?.storage): Promise<boolean> {
  try { return (await storage?.persisted?.()) || (await storage?.persist?.()) || false } catch { return false }
}

/* ---------- lembrete de backup ---------- */

export const BACKUP_EVERY_DAYS = 14
const BACKUP_KEY = 'treino_backup'     // dia do último backup exportado
const SNOOZE_KEY = 'treino_backup_adiado'   // lembrar de novo a partir deste dia

const read = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* sem espaço: o lembrete volta */ } }
const dayNumber = (iso: string) => Math.round(Date.parse(iso + 'T00:00:00Z') / 86400000)

export const lastBackup = () => read(BACKUP_KEY)
export function backupDone(day = todayISO()) { write(BACKUP_KEY, day) }
export function snoozeBackup(day = todayISO(), days = 3) {
  write(SNOOZE_KEY, new Date((dayNumber(day) + days) * 86400000).toISOString().slice(0, 10))
}

type Dated = { d?: string }
/** O primeiro dia com algo que valha a pena guardar, ou null num app ainda vazio. */
function firstDay(S: State): string | null {
  const days = [S.workouts, S.bodyweight, S.measurements].flatMap(l => (Array.isArray(l) ? l as Dated[] : [])).map(x => x?.d)
    .concat(Object.values((S.activities || {}) as Record<string, Dated>).map(a => a?.d))
    .filter((d): d is string => /^\d{4}-\d{2}-\d{2}$/.test(d || ''))
  return days.length ? days.reduce((a, b) => (a < b ? a : b)) : null
}

/** Há quantos dias os dados estão sem backup, ou null quando ainda não é hora de lembrar. */
export function backupDue(S: State, day = todayISO()): number | null {
  const first = firstDay(S)
  if (!first) return null
  const snooze = read(SNOOZE_KEY)
  if (snooze && day < snooze) return null
  const age = dayNumber(day) - dayNumber(lastBackup() || first)
  return age >= BACKUP_EVERY_DAYS ? age : null
}

/**
 * Entrega um arquivo. No app instalado do iPhone um download de blob não tem para onde ir; a
 * folha de compartilhar tem "Salvar em Arquivos". Devolve false quando a pessoa desistiu.
 */
export async function handOver(blob: Blob, name: string): Promise<boolean> {
  const file = new File([blob], name, { type: blob.type })
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true } catch (e) {
      if ((e as Error)?.name === 'AbortError') return false
      // Recusado por outro motivo: segue para o download comum.
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  return true
}
