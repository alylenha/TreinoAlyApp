// Os horários da semana e o que eles viram na agenda Google. Só contas, sem rede (google.js) nem tela (Horarios.jsx).
import { modeOf } from '../lib/history.ts'
import { isoOf } from '../lib/format.ts'
import type { State } from '../types/model.ts'
import { textoDoPlano } from './dados.ts'

export type Tipo = 'treino' | 'pilates' | 'natacao'
/** `hora` é a de sempre. Em `dias`, a chave é o dia da semana (0 = domingo) e o valor, a hora daquele dia; '' segue a de sempre. */
export interface Horario { hora: string; min: number; dias: Record<string, string> }
export const TIPOS: { tipo: Tipo; nome: string; min: number }[] = [
  { tipo: 'treino', nome: 'Musculação', min: 60 },
  { tipo: 'pilates', nome: 'Pilates', min: 60 },
  { tipo: 'natacao', nome: 'Natação', min: 45 },
]
type Com = State & { horarios?: Partial<Record<Tipo, Horario>> }

export const horarioDe = (S: State, tipo: Tipo): Horario =>
  (S as Com).horarios?.[tipo] || { hora: '', min: TIPOS.find(t => t.tipo === tipo)!.min, dias: {} }

const fichasDoDia = (S: State, dia: number) => ([] as string[]).concat((S.week as Record<string, string | string[]>)?.[dia] || [])
  .flatMap(id => S.routines.find(r => r.id === id) || [])

/** Os dias com horário. Os da musculação saem do Plano; os das aulas são os marcados aqui. */
export function diasDe(S: State, tipo: Tipo): number[] {
  const { dias } = horarioDe(S, tipo)
  return [0, 1, 2, 3, 4, 5, 6].filter(d => (tipo === 'treino' ? fichasDoDia(S, d).length > 0 : dias[d] != null))
}
export const horaEm = (S: State, tipo: Tipo, dia: number): string => horarioDe(S, tipo).dias[dia] || horarioDe(S, tipo).hora

function mudar(s: State, tipo: Tipo, novo: Partial<Horario>): void {
  const c = s as Com
  c.horarios = { ...c.horarios, [tipo]: { ...horarioDe(s, tipo), ...novo } }
}
export const mudarHora = (s: State, tipo: Tipo, hora: string) => mudar(s, tipo, { hora })
export const mudarMinutos = (s: State, tipo: Tipo, min: number) => mudar(s, tipo, { min })
/** A hora de um dia só. A igual à de sempre volta a segui-la. */
export function mudarHoraDoDia(s: State, tipo: Tipo, dia: number, hora: string): void {
  const h = horarioDe(s, tipo)
  mudar(s, tipo, { hora: h.hora || hora, dias: { ...h.dias, [dia]: hora === h.hora || !h.hora ? '' : hora } })
}
export function marcarDia(s: State, tipo: Tipo, dia: number, sim: boolean): void {
  const dias = { ...horarioDe(s, tipo).dias }
  if (sim) dias[dia] = ''; else delete dias[dia]
  mudar(s, tipo, { dias })
}

const CURTO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
/** "seg, qua e sex às 07:00"; com horas diferentes, "seg 07:00, qua 18:00". */
export function resumo(S: State, tipo: Tipo, ordem = [1, 2, 3, 4, 5, 6, 0]): string {
  const tem = diasDe(S, tipo), dias = ordem.filter(d => tem.includes(d))
  if (!dias.length) return tipo === 'treino' ? 'Nenhuma ficha na semana' : 'Escolha os dias e o horário'
  const horas = dias.map(d => horaEm(S, tipo, d))
  if (horas.some(h => !h)) return 'Falta escolher o horário'
  if (new Set(horas).size > 1) return dias.map((d, i) => `${CURTO[d]} ${horas[i]}`).join(', ')
  const nomes = dias.map(d => CURTO[d])
  return `${dias.length === 7 ? 'todos os dias' : nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] : nomes[0]} às ${horas[0]}`
}

/* ---------- o que vai para a agenda ---------- */

export interface Evento { chave: string; dia: number; hora: string; min: number; titulo: string; texto: string; marca: string }

/** Um resumo curto do conteúdo, para saber se o evento da agenda ainda é igual. */
function marcaDe(t: string): string {
  let h = 5381
  for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0
  return h.toString(36)
}

/** Um evento por semana para cada dia com horário. Sem hora escolhida, o dia fica de fora. */
export function eventosDa(S: State, nomeEx: (id: string) => string): Evento[] {
  return TIPOS.flatMap(({ tipo, nome }) => diasDe(S, tipo).flatMap(dia => {
    const hora = horaEm(S, tipo, dia)
    if (!hora) return []
    const fichas = tipo === 'treino' ? fichasDoDia(S, dia) : []
    const titulo = tipo === 'treino' ? fichas.map(r => r.name).join(' + ') : nome
    const texto = fichas.map(r => [
      ...(fichas.length > 1 ? [r.name] : []),
      ...r.ex.map(e => `• ${nomeEx(e.id)}: ${textoDoPlano({ ...e, mode: modeOf(e) } as Parameters<typeof textoDoPlano>[0])}`),
    ].join('\n')).join('\n\n')
    const { min } = horarioDe(S, tipo)
    return [{ chave: `${tipo}-${dia}`, dia, hora, min, titulo, texto, marca: marcaDe([dia, hora, min, titulo, texto].join('|')) }]
  }))
}
export const assinatura = (evs: Evento[]) => evs.map(e => e.chave + ':' + e.marca).sort().join(' ')

/** O corpo do evento na API do Google: semanal, a partir da próxima vez que o dia cai (hoje conta). */
export function corpoDo(e: Evento, agora: Date, fuso: string) {
  const [h, m] = e.hora.split(':').map(Number) as [number, number]
  const falta = (e.dia - agora.getDay() + 7) % 7
  const quando = (min: number) => {
    const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + falta, h, m + min)
    return { dateTime: `${isoOf(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:00`, timeZone: fuso }
  }
  return {
    summary: e.titulo, description: e.texto, start: quando(0), end: quando(e.min), recurrence: ['RRULE:FREQ=WEEKLY'],
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 15 }] },
    extendedProperties: { private: { treino: '1', chave: e.chave, marca: e.marca, valendo: '1' } },
  }
}

export interface NaAgenda {
  id: string; status?: string; recurringEventId?: string
  start?: { dateTime?: string }; extendedProperties?: { private?: Record<string, string> }
}
export type Passo = { faz: 'criar'; ev: Evento } | { faz: 'apagar'; id: string } | { faz: 'encerrar'; id: string; corpo: object }

/**
 * O que falta para a agenda ficar igual ao app. Uma série que mudou não é editada: ela termina ontem e outra
 * começa hoje, para o que já passou continuar na agenda como foi. A que ainda nem começou é só apagada.
 */
export function passos(evs: Evento[], naAgenda: NaAgenda[], agora: Date): Passo[] {
  const meiaNoite = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate())
  const ate = new Date(meiaNoite.getTime() - 1000).toISOString().replace(/[-:]|\.\d+/g, '')
  const certos = new Set<string>(), fora: Passo[] = []
  for (const g of naAgenda) {
    const p = g.extendedProperties?.private
    if (g.recurringEventId || g.status === 'cancelled' || p?.treino !== '1' || p.valendo !== '1') continue
    if (!certos.has(p.chave!) && evs.some(e => e.chave === p.chave && e.marca === p.marca)) { certos.add(p.chave!); continue }
    fora.push(new Date(g.start?.dateTime || 0) >= meiaNoite ? { faz: 'apagar', id: g.id }
      : { faz: 'encerrar', id: g.id, corpo: { recurrence: [`RRULE:FREQ=WEEKLY;UNTIL=${ate}`], extendedProperties: { private: { ...p, valendo: '0' } } } })
  }
  // Primeiro cria: se a rede cair no meio, sobra evento repetido, que a próxima vez tira, e não um dia vazio.
  return [...evs.filter(e => !certos.has(e.chave)).map((ev): Passo => ({ faz: 'criar', ev })), ...fora]
}
