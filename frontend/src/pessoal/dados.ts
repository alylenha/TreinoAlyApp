// Versão pessoal: as contas das telas simples (Hoje, Plano, Evolução e o treino), sem React.
// Tudo lê e escreve os mesmos campos do openGym, então backup, importação e histórico continuam valendo.
import { isSideSet, isWarmupRow, setSideField, syncSideAggregate, WEIGHT_ORIGIN_MANUAL } from '../lib/workout-model.ts'
import { cascadeWeight } from '../lib/history/row-edit.ts'
import { bodyweightAt, weighInAt } from '../lib/bodyweight.js'
import { addWeighIn } from '../lib/weigh-ins.js'
import { activitiesOf } from '../lib/activities.js'
import { emptyMeasurement, normalizeMeasurementsState } from '../lib/measurements.js'
import { workoutAt } from '../lib/history.ts'
import { isoOf } from '../lib/format.ts'
import type { Entry, ISODate, SetRow, State, Workout } from '../types/model.ts'

/* ---------- séries ---------- */

/** Marca ou desmarca a série inteira. Uma série por lado conta os dois lados de uma vez. */
export function alternarSerie(row: SetRow, agora = Date.now()): SetRow {
  const done = !row.done
  const base = isSideSet(row)
    ? syncSideAggregate({ ...row, sides: { L: { ...row.sides.L, done }, R: { ...row.sides.R, done } } })
    : { ...row, done }
  if (done) return { ...base, at: agora }
  const { at: _at, ...rest } = base as SetRow & { at?: number }
  return rest
}

/** O número que a tela mostra num campo: numa série por lado, o de um lado só. */
export function valorDaSerie(row: SetRow, campo: string): number | null {
  const v = isSideSet(row) && (campo === 'w' || campo === 'r') ? (row.sides.L as SetRow)[campo] : row[campo]
  return typeof v === 'number' ? v : null
}

/** Muda um campo. A carga nova segue para as séries abaixo que ainda tinham a antiga. */
export function mudarSerie(entry: Entry, i: number, campo: string, v: number | null): void {
  const row = entry.sets[i]
  if (!row) return
  const prev = valorDaSerie(row, 'w')
  if (isSideSet(row)) {
    entry.sets[i] = setSideField(setSideField(row, 'L', campo, v ?? 0), 'R', campo, v ?? 0)
  } else {
    const next: SetRow = { ...row }
    if (v == null) delete next[campo]; else next[campo] = v
    if (campo === 'w') next.weightOrigin = WEIGHT_ORIGIN_MANUAL
    entry.sets[i] = next
  }
  if (campo === 'w') entry.sets = cascadeWeight(entry.sets, i, v, undefined, 0, { prev })
}

/* ---------- o cronômetro circular ---------- */

/** Graus de um clique do anel: 24 por volta. */
export const GRAUS = 15
/** Quanto o dedo girou entre dois ângulos, pelo caminho mais curto (de 179 para -179 são 2 graus). */
export const giro = (de: number, para: number) => ((para - de + 540) % 360 + 360) % 360 - 180
/** Os cliques completos numa soma de graus, para os dois lados. */
export const dentes = (graus: number) => Math.trunc(graus / GRAUS) || 0
/** O passo de cada campo; o da carga é o do exercício. */
export const passoDe = (campo: string, carga: number) => (campo === 'w' ? carga : ({ sec: 5, speed: 0.5, m: 5 } as Record<string, number>)[campo] ?? 1)
/** O valor depois de `n` passos. Só a carga chega a zero. */
export function ajustar(v: number | null, n: number, passo: number, campo: string): number {
  const novo = Math.round(((v || 0) + n * passo) * 100) / 100
  return Math.max(campo === 'w' ? 0 : Math.min(passo, v || passo), novo)
}
export const relogio = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`

const num = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',')
export const tempo = (sec: number) => (sec >= 60 ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}` : `${Math.round(sec)} s`)

/** Uma série em texto: "60 kg × 8", "30 s", "20 min". */
export function textoDaSerie(row: SetRow, unidade = 'kg'): string {
  if (Number(row.min) > 0) return `${num(Number(row.min))} min${Number(row.km) > 0 ? ` · ${num(Number(row.km))} km` : ''}`
  const w = valorDaSerie(row, 'w')
  const carga = w ? `${num(w)} ${unidade}` : ''
  if (Number(row.sec) > 0) return [carga, tempo(Number(row.sec))].filter(Boolean).join(' × ')
  if (Number(row.m) > 0) return [carga, `${num(Number(row.m))} m`].filter(Boolean).join(' × ')
  const r = valorDaSerie(row, 'r') || 0
  const reps = isSideSet(row) ? `${num(r)} por lado` : num(r)
  return carga ? `${carga} × ${reps}` : isSideSet(row) ? reps : `${reps} reps`
}

/** As séries feitas numa linha só, juntando as iguais: "3 × 60 kg × 8". */
export function textoDasSeries(sets: SetRow[] | undefined, unidade = 'kg'): string {
  const out: { t: string; n: number }[] = []
  for (const s of sets || []) {
    if (isWarmupRow(s) || s.done === false) continue
    const t = textoDaSerie(s, unidade)
    const last = out[out.length - 1]
    if (last && last.t === t) last.n++; else out.push({ t, n: 1 })
  }
  return out.map(x => (x.n > 1 ? `${x.n} × ${x.t}` : x.t)).join(', ')
}

/** O plano de um exercício: "3 × 8 a 12". */
export function textoDoPlano(ex: { sets?: number; reps?: number; repsMin?: number; sec?: number; min?: number; m?: number; mode?: string; side?: boolean }): string {
  const sets = ex.sets || 1
  if (Number(ex.min) > 0 && !ex.reps) return `${num(Number(ex.min))} min`
  if (ex.mode === 'time' || (Number(ex.sec) > 0 && !ex.reps)) return `${sets} × ${tempo(Number(ex.sec) || 0)}${ex.side ? ' por lado' : ''}`
  if (ex.mode === 'distance') return `${sets} × ${num(Number(ex.m) || 0)} m`
  const lado = ex.side ? 2 : 1
  const max = (ex.reps || 0) / lado, min = (ex.repsMin || 0) / lado
  return `${sets} × ${min && min < max ? `${num(min)} a ${num(max)}` : num(max)}${ex.side ? ' por lado' : ''}`
}

/* ---------- semana e fichas ---------- */

type Semana = Record<string, string | string[] | undefined>
/** Leva uma ficha de um dia para outro. Sem `de` ela só entra; sem `para` ela só sai. Nunca repete no mesmo dia. */
export function moverNaSemana(week: Semana, id: string, de: number | null, para: number | null): void {
  if (de === para) return
  const doDia = (dia: number) => ([] as string[]).concat(week[dia] || [])
  if (de != null) {
    const resto = doDia(de).filter(x => x !== id)
    if (resto.length) week[de] = resto; else delete week[de]
  }
  if (para != null && !doDia(para).includes(id)) week[para] = [...doDia(para), id]
}

/** "Empurrar: peito e ombro" vira título e detalhe. Sem os dois-pontos, é tudo título. */
export function partesDoNome(nome: string): [string, string] {
  const i = nome.indexOf(': ')
  return i > 0 && nome.slice(i + 2).trim() ? [nome.slice(0, i), nome.slice(i + 2).trim()] : [nome, '']
}

/* ---------- medidas ---------- */

export interface Medida { key: string; nome: string; unidade: string }
export const CORPO: Medida[] = [
  { key: 'peso', nome: 'Peso', unidade: 'kg' },
  { key: 'bodyFat', nome: 'Gordura', unidade: '%' },
]
export const CIRCUNFERENCIAS: Medida[] = [
  { key: 'shoulders', nome: 'Ombros', unidade: 'cm' },
  { key: 'chest', nome: 'Peito', unidade: 'cm' },
  { key: 'waist', nome: 'Cintura', unidade: 'cm' },
  { key: 'hips', nome: 'Quadril', unidade: 'cm' },
  { key: 'culote', nome: 'Culote', unidade: 'cm' },
  { key: 'upperArmRight', nome: 'Braço direito', unidade: 'cm' },
  { key: 'upperArmLeft', nome: 'Braço esquerdo', unidade: 'cm' },
  { key: 'thighRight', nome: 'Coxa direita', unidade: 'cm' },
  { key: 'thighLeft', nome: 'Coxa esquerda', unidade: 'cm' },
  { key: 'calfRight', nome: 'Panturrilha direita', unidade: 'cm' },
  { key: 'calfLeft', nome: 'Panturrilha esquerda', unidade: 'cm' },
]
export const CAMPOS = [...CORPO, ...CIRCUNFERENCIAS]
/** Não é digitada: sai do peso e da gordura do mesmo dia. */
export const MASSA_MAGRA: Medida = { key: 'magra', nome: 'Massa magra', unidade: 'kg' }

export interface Ponto { t: number; y: number; d: ISODate }
type Lido = { d: ISODate; t?: number; w?: number; [k: string]: unknown }
const lista = (v: unknown): Lido[] => (Array.isArray(v) ? v as Lido[] : [])
const meioDia = (d: ISODate) => new Date(d + 'T12:00:00').getTime()

/** Os registros de uma medida, do mais antigo para o mais novo. */
export function pontosDe(S: State, key: string): Ponto[] {
  if (key === 'peso') return lista(S.bodyweight).filter(b => Number(b.w) > 0).map(b => ({ t: weighInAt(b), y: Number(b.w), d: b.d })).sort((a, b) => a.t - b.t)
  if (key === 'magra') {
    return pontosDe(S, 'bodyFat').flatMap(p => {
      const w = bodyweightAt(S.bodyweight, p.t, 7)
      return w == null ? [] : [{ ...p, y: Math.round(w * (100 - p.y)) / 100 }].map(x => ({ ...x, y: Math.round(x.y * 10) / 10 }))
    })
  }
  return lista(S.measurements).filter(m => typeof m[key] === 'number').map(m => ({ t: meioDia(m.d), y: m[key] as number, d: m.d })).sort((a, b) => a.t - b.t)
}

/** O último valor de cada medida que já tem registro, e quanto mudou desde o anterior. */
export function quadroDeMedidas(S: State): (Medida & { valor: number; muda: number | null })[] {
  return [CORPO[0]!, CORPO[1]!, MASSA_MAGRA, ...CIRCUNFERENCIAS].flatMap(m => {
    const p = pontosDe(S, m.key)
    if (!p.length) return []
    const a = p[p.length - 1]!, b = p[p.length - 2]
    return [{ ...m, valor: a.y, muda: b ? Math.round((a.y - b.y) * 10) / 10 : null }]
  })
}

/** O que já foi anotado num dia, para corrigir sem digitar tudo de novo. */
export function medidasDoDia(S: State, d: ISODate): Record<string, number | null> {
  const m = lista(S.measurements).find(x => x.d === d)
  const b = lista(S.bodyweight).find(x => x.d === d)
  return Object.fromEntries(CAMPOS.map(c => [c.key, c.key === 'peso' ? (b?.w ?? null) : typeof m?.[c.key] === 'number' ? m[c.key] as number : null]))
}

/** Grava as medidas de um dia. Um campo vazio tira o valor; o que esta tela não mostra fica como estava. */
export function gravarMedidas(s: State, d: ISODate, valores: Record<string, number | null>): void {
  const antes = medidasDoDia(s, d)
  const peso = valores.peso ?? null
  if (peso !== antes.peso) {
    s.bodyweight = lista(s.bodyweight).filter(b => b.d !== d) as State['bodyweight']
    if (peso) addWeighIn(s, { d, w: peso } as object)
  }
  const outros = CAMPOS.filter(c => c.key !== 'peso')
  if (outros.every(c => (valores[c.key] ?? null) === antes[c.key])) return
  const atual = lista(s.measurements).find(x => x.d === d)
  const novo = { ...(atual || emptyMeasurement(d, lista(s.customMeasurements))), t: Date.now() } as Lido
  for (const c of outros) novo[c.key] = valores[c.key] || null
  const resto = lista(s.measurements).filter(x => x.d !== d)
  const temAlgo = Object.entries(novo).some(([k, v]) => k !== 'd' && k !== 't' && (typeof v === 'number' || typeof v === 'string'))
    || lista(novo.other).some(o => o.value != null)
  s.measurements = (temAlgo ? [...resto, novo] : resto) as State['measurements']
  normalizeMeasurementsState(s)
}

/* ---------- histórico ---------- */

export type Feito =
  | { tipo: 'treino'; id: string; d: ISODate; t: number; nome: string; detalhe: string; w: Workout }
  | { tipo: 'atividade'; id: string; d: ISODate; t: number; nome: string; detalhe: string; sport: string }

const NOME_ESPORTE: Record<string, string> = {
  run: 'Corrida', ride: 'Bicicleta', swim: 'Natação', hike: 'Trilha', row: 'Remo', ski: 'Esqui', football: 'Futebol', racket: 'Raquete',
  ball: 'Bola', climb: 'Escalada', fight: 'Luta', yoga: 'Yoga', dance: 'Dança', other: 'Atividade',
}

/** Treinos e aulas juntos, do mais novo para o mais antigo. */
export function historico(S: State): Feito[] {
  const treinos = (S.workouts || []).map((w): Feito => {
    const series = w.entries.reduce((n, e) => n + (e.sets || []).filter(x => x.done && !isWarmupRow(x)).length, 0)
    const min = w.start && w.end ? Math.round((w.end - w.start) / 60000) : 0
    return { tipo: 'treino', id: w.id, d: w.d, t: workoutAt(w), nome: w.name || 'Treino livre', w,
      detalhe: [min > 0 ? `${min} min` : '', `${series} ${series === 1 ? 'série' : 'séries'}`].filter(Boolean).join(' · ') }
  })
  type Atividade = { id: string; d: ISODate; sport: string; min: number; km?: number; title?: string; note?: string }
  const aulas = (activitiesOf(S) as Atividade[]).map((a): Feito => ({
    tipo: 'atividade', id: a.id, d: a.d, t: meioDia(a.d), sport: a.sport, nome: a.title || NOME_ESPORTE[a.sport] || 'Atividade',
    detalhe: [`${a.min} min`, a.km ? `${Math.round(a.km * 1000).toLocaleString('pt-BR')} m` : '', a.note].filter(Boolean).join(' · '),
  }))
  return [...treinos, ...aulas].sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : b.t - a.t))
}

/* ---------- frequência ---------- */

export type Periodo = 'ano' | 'mes' | '90'
/** O primeiro e o último dia do período. `atras` volta meses ou anos inteiros; os 90 dias terminam sempre hoje. */
export function limitesDoPeriodo(periodo: Periodo, hoje: ISODate, atras = 0): { de: ISODate; ate: ISODate } {
  const [a = 0, m = 1, d = 1] = hoje.split('-').map(Number)
  const dia = (...x: [number, number, number]) => isoOf(new Date(...x, 12))
  if (periodo === 'ano') return { de: dia(a - atras, 0, 1), ate: dia(a - atras, 11, 31) }
  if (periodo === 'mes') return { de: dia(a, m - 1 - atras, 1), ate: dia(a, m - atras, 0) }
  return { de: dia(a, m - 1, d - 89), ate: hoje }
}

export interface DiaDeFrequencia { d: ISODate; feitos: string[] }
/** Todos os dias de `de` até `ate`, com o nome do que foi feito em cada um. */
export function frequencia(feitos: Pick<Feito, 'd' | 'nome'>[], de: ISODate, ate: ISODate): DiaDeFrequencia[] {
  const porDia = new Map<ISODate, string[]>()
  for (const f of feitos) porDia.set(f.d, [...(porDia.get(f.d) || []), f.nome])
  const dias: DiaDeFrequencia[] = []
  for (const x = new Date(de + 'T12:00:00'); isoOf(x) <= ate; x.setDate(x.getDate() + 1)) {
    const d = isoOf(x)
    dias.push({ d, feitos: porDia.get(d) || [] })
  }
  return dias
}
