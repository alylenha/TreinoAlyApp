// Da meta desenhada no boneco para um plano da semana: musculação, pilates e natação. Regras fixas, sem IA e sem React.
// Volume: 12 a 20 séries por músculo por semana é a faixa sugerida para crescer (Baz-Valle et al., 2022, PMC8884877).
// O foco vai para o começo dessa faixa; o resto fica com menos, para caber na semana junto com as aulas.
import type { ISODate, Routine, RoutineSlot, State } from '../types/model.ts'
import { activitiesOf } from '../lib/activities.js'
import { todayISO } from '../lib/format.ts'
import { diasDe, horaEm, horarioDe, marcarDia, type Horario } from './agenda.ts'
import { mudancas, pedeSecar, type Corpo, type Meta } from './corpo.ts'

export type Grupo = 'peito' | 'costas' | 'ombro' | 'biceps' | 'triceps' | 'quadriceps' | 'posterior' | 'gluteo' | 'panturrilha' | 'abdomen'
export const NOME_GRUPO: Record<Grupo, string> = {
  peito: 'peito', costas: 'costas', ombro: 'ombros', biceps: 'bíceps', triceps: 'tríceps', quadriceps: 'quadríceps',
  posterior: 'posterior de coxa', gluteo: 'glúteos', panturrilha: 'panturrilhas', abdomen: 'abdômen',
}
const FOCO = 14, FOCO_DIVIDIDO = 12
const SESSAO = 21   // séries no máximo por dia
const BASE: Record<Grupo, number> = { peito: 8, costas: 9, ombro: 6, biceps: 5, triceps: 5, quadriceps: 8, posterior: 6, gluteo: 3, panturrilha: 5, abdomen: 3 }

/** O que treinar mais para crescer cada área. */
const CRESCE: Record<string, Grupo[]> = {
  ombros: ['ombro'], peito: ['peito'], braco: ['triceps', 'biceps'], quadril: ['gluteo'], culote: ['gluteo'],
  coxa: ['quadriceps', 'posterior'], panturrilha: ['panturrilha'], cintura: [],
}

// Os exercícios da ficha que o Aly já usa: [grupo, máximo de repetições, mínimo, descanso, anotação].
type Item = [Grupo, number, number, number, string?]
const PESADO = 'Pare com 1 a 2 repetições na reserva.'
const ISOLADO = 'Deixe 2 repetições na reserva nas primeiras séries e 0 a 1 na última.'
export const BANCO: Record<string, Item> = {
  '0043': ['quadriceps', 8, 6, 180, PESADO + ' Desça até onde a lombar continuar neutra.'], '0585': ['quadriceps', 15, 10, 90, ISOLADO],
  '2267': ['quadriceps', 12, 10, 120, 'Desça até onde o quadril não sair do encosto.'],
  '0085': ['posterior', 10, 8, 150, PESADO + ' Leve o quadril para trás, com a lombar neutra.'], '0599': ['posterior', 12, 10, 90, ISOLADO],
  '1060': ['gluteo', 12, 8, 120, 'Suba até alinhar tronco e coxas, sem arquear a lombar.'], '2146': ['gluteo', 12, 10, 90, 'Segure um instante em cima.'],
  '0605': ['panturrilha', 15, 10, 60, 'Desça até alongar bem.'], '0594': ['panturrilha', 15, 10, 60, 'Desça até alongar bem.'],
  '0025': ['peito', 8, 6, 180, PESADO + ' Use as travas de segurança ou peça ajuda.'], '3869': ['peito', 12, 10, 90, ISOLADO], '0314': ['peito', 12, 8, 120, 'Banco a uns 30 graus.'],
  '2291': ['costas', 12, 8, 120, 'Deixe os braços alongarem em cima.'], '9698': ['costas', 12, 8, 120, 'Deixe as escápulas abrirem embaixo.'],
  '7583': ['costas', 12, 8, 120, 'Pegada neutra. Alongue bem em cima.'], '0861': ['costas', 12, 8, 120, 'Tronco parado. Segure a volta.'],
  '0334': ['ombro', 15, 12, 75, 'Suba para os lados sem balanço.'], '0154': ['ombro', 15, 12, 75, 'Pense em varrer para fora, sem puxar.'], '0178': ['ombro', 15, 12, 75, 'Cabo por baixo, volta controlada.'],
  '0372': ['biceps', 12, 8, 90, 'Desça até quase estender o braço.'], '0313': ['biceps', 12, 10, 75, 'Sem balançar o tronco.'], '11763': ['biceps', 12, 10, 75, 'Braços atrás do tronco.'],
  '0194': ['triceps', 12, 10, 90, 'Alongue bem atrás da cabeça.'], '0201': ['triceps', 12, 10, 75, 'Cotovelos parados ao lado do corpo.'],
  '0872': ['abdomen', 15, 10, 60, 'Suba o quadril com o abdômen, sem embalo.'],
}

interface Sessao { id: string; nome: string; detalhe: string; emoji: string; ex: string[]; extra?: Partial<Record<Grupo, string>> }
const S = (id: string, nome: string, detalhe: string, emoji: string, ex: string, extra?: Sessao['extra']): Sessao => ({ id, nome, detalhe, emoji, ex: ex.split(' '), extra })
// `extra`: o exercício que só entra quando aquele músculo é foco.
const PERNAS1 = S('pernas1', 'Pernas 1', 'quadríceps', 'legs', '0043 0085 0585 0605', { gluteo: '2146' })
const EMPURRAR = S('empurrar', 'Empurrar', 'peito, ombro e tríceps', 'barbell', '0025 3869 0334 0194')
const PUXAR = S('puxar', 'Puxar', 'costas, ombro e bíceps', 'pullup', '2291 9698 0154 0372', { biceps: '0313' })
const PERNAS2 = S('pernas2', 'Pernas 2', 'posterior e glúteo', 'legs', '0599 1060 2267 0594 0872')
const SUPERIOR = S('superior', 'Superior', 'parte de cima completa', 'dumbbell', '0314 7583 0861 0178 11763 0201')
const SUP1 = S('superior1', 'Superior 1', 'peito, costas e braço', 'dumbbell', '0025 2291 0334 0194 0372')
const SUP2 = S('superior2', 'Superior 2', 'costas, peito e ombro', 'dumbbell', '9698 0314 0178 11763 0201 0154')
const CORPO1 = S('corpo1', 'Corpo inteiro 1', '', 'dumbbell', '0043 0025 9698 0334 0372 0605')
const CORPO2 = S('corpo2', 'Corpo inteiro 2', '', 'dumbbell', '0085 2291 0314 1060 0194 0872')
const CORPO3 = S('corpo3', 'Corpo inteiro 3', '', 'dumbbell', '2267 7583 3869 0599 0178 0201 11763', { panturrilha: '0594' })
const DIVISAO: Sessao[][] = [[], [CORPO1], [CORPO1, CORPO2], [CORPO1, CORPO2, CORPO3], [SUP1, PERNAS1, SUP2, PERNAS2], [PERNAS1, EMPURRAR, PUXAR, PERNAS2, SUPERIOR]]

const LEVES: Record<'core' | 'leve', Routine> = {
  core: { id: 'meta-core', name: 'Core leve', emoji: 'abs', prog: 'off', note: 'Dia leve, uns 15 minutos, sem chegar à falha. Se estiver sem energia, pule.', ex: [
    { id: '0276', sets: 2, reps: 20, prog: 'off', restSec: 45, side: true, note: '10 de cada lado, devagar, com a lombar encostada no chão.' },
    { id: '1202', sets: 2, reps: 24, prog: 'off', restSec: 45, side: true, note: '12 de cada lado. O tronco não gira.' },
    { id: '1470', mode: 'time', sets: 2, sec: 30, prog: 'off', restSec: 45, side: true, note: '30 segundos de cada lado.' }] },
  leve: { id: 'meta-leve', name: 'Recuperação', emoji: 'heart', prog: 'off', note: 'Opcional. Se dormiu mal ou o rendimento caiu, descanse por completo.', ex: [
    { id: '0828', mode: 'cardio', sets: 1, min: 20, speed: 5, prog: 'off', note: 'Ritmo de conversa.' },
    { id: '1241', sets: 2, reps: 16, prog: 'off', restSec: 45, side: true, note: '8 de cada lado, devagar.' },
    { id: '0463', mode: 'time', sets: 2, sec: 30, prog: 'off', restSec: 45, note: 'Corpo alinhado, sem prender a respiração.' }] },
}

export interface Dias { musculacao: number[]; pilates: number[]; natacao: number[] }
export interface Nado { semana: number; metros: number; tiros: number; texto: string }
export interface Plano {
  focos: Grupo[]; secar: boolean; fichas: Routine[]; semana: Partial<Record<number, string>>; dias: Dias
  series: Partial<Record<Grupo, number>>; nado: Nado[]; pilates: string
}
/** O que fica guardado depois de aceito. Os dias moram em S.week e, os das aulas, em S.horarios (agenda.ts). */
export interface PlanoSalvo { d: ISODate; nado: Nado[]; pilates: string; focos: Grupo[] }
type Aula = 'pilates' | 'natacao'
const AULAS: { tipo: Aula; nome: string }[] = [{ tipo: 'pilates', nome: 'Pilates' }, { tipo: 'natacao', nome: 'Natação' }]
type Extras = State & { planoDaMeta?: PlanoSalvo | null; semanaAnterior?: { week: State['week']; aulas: Record<Aula, Horario['dias']> } | null }
export const planoSalvo = (s: State) => (s as Extras).planoDaMeta || null
export const temSemanaAnterior = (s: State) => !!(s as Extras).semanaAnterior

/** Os músculos que a meta pede para crescer, do maior pedido para o menor. */
export function focosDa(agora: Corpo, meta: Pick<Meta, 'alvo' | 'gordura'>): Grupo[] {
  const m = mudancas(agora, meta).filter(x => x.key !== 'gordura' && x.dif >= 0.5).sort((a, b) => b.dif / b.de - a.dif / a.de)
  return [...new Set(m.flatMap(x => CRESCE[x.key] || []))].slice(0, 4)
}

const ordenar = (d: number[]) => [...new Set(d)].sort((a, b) => (a + 6) % 7 - (b + 6) % 7)   // de segunda a domingo

/** Natação em 4 semanas: sobe um pouco e alivia na última. Múltiplos de 50 m, ida e volta na piscina de 25 m. */
export function nadoEm4(metros: number, secar: boolean): Nado[] {
  const base = Math.max(400, Math.round(metros / 50) * 50)
  return [1, 1.1, 1.2, 0.9].map((f, i) => {
    const total = Math.round(base * f / 50) * 50, tiros = (total - 200) / 50
    return { semana: i + 1, metros: total, tiros,
      texto: `100 m leve, ${tiros} × 50 m ${secar ? 'em ritmo forte e constante' : 'em ritmo confortável'} com 30 s de pausa, 100 m solto` }
  })
}

function focoDoPilates(focos: Grupo[], secar: boolean): string {
  const pernas = focos.some(f => ['quadriceps', 'posterior', 'gluteo', 'panturrilha'].includes(f))
  const cima = focos.some(f => ['peito', 'ombro', 'biceps', 'triceps'].includes(f))
  return ['centro do corpo e postura', pernas && 'mobilidade de quadril', cima && 'mobilidade de ombros', !pernas && !cima && secar && 'corpo todo em ritmo contínuo'].filter(Boolean).join(', ')
}

/** Os dias de partida: os que o Aly já usa, senão pilates e natação em seg, qua e sex, e domingo livre. */
export function diasIniciais(s: State): Dias {
  const ou = (dias: number[], padrao: number[]) => (dias.length ? ordenar(dias) : padrao)
  return { musculacao: ou(diasDe(s, 'treino'), [1, 2, 3, 4, 5, 6]), pilates: ou(diasDe(s, 'pilates'), [1, 3, 5]), natacao: ou(diasDe(s, 'natacao'), [1, 3, 5]) }
}
/** A distância da última natação anotada; sem nenhuma, 600 m. */
export function metrosDeAgora(s: State): number {
  const n = (activitiesOf(s) as { d: string; sport: string; km?: number }[]).filter(a => a.sport === 'swim' && a.km).sort((a, b) => (a.d < b.d ? 1 : -1))[0]
  return n ? n.km! * 1000 : 600
}

export function montarPlano(agora: Corpo, meta: Pick<Meta, 'alvo' | 'gordura'>, dias: Dias, metros: number): Plano {
  const focos = focosDa(agora, meta), secar = pedeSecar(mudancas(agora, meta))
  const musc = ordenar(dias.musculacao), aula = new Set([...dias.pilates, ...dias.natacao])
  const sessoes = DIVISAO[Math.min(5, musc.length)]!

  // Com 6 ou 7 dias, um vira core leve (de preferência em dia de aula, no meio da semana) e o outro, recuperação.
  const semana: Plano['semana'] = {}, fichas: Routine[] = [], pesados = [...musc]
  if (musc.length === 7) { const d = pesados.pop()!; semana[d] = LEVES.leve.id }
  if (musc.length >= 6) {
    const meio = [2, 1, 3, 4, 0, 5]
    const i = meio.find(x => aula.has(pesados[x]!)) ?? 2
    semana[pesados.splice(i, 1)[0]!] = LEVES.core.id
  }

  const vagas = sessoes.map(s => {
    const mais = focos.flatMap(f => (s.extra?.[f] ? [s.extra[f]!] : []))
    const ids = [...s.ex, ...mais]
    // Os pesados com barra abrem a sessão, com o corpo descansado; depois o foco, depois o resto.
    const vez = (id: string) => (BANCO[id]![3] >= 150 ? 0 : focos.includes(BANCO[id]![0]) ? 1 : 2)
    return [...ids].sort((a, b) => vez(a) - vez(b)).map(id => ({ id, g: BANCO[id]![0], sets: 2 }))
  })
  const series: Plano['series'] = {}
  const total = (i: number) => vagas[i]!.reduce((n, x) => n + x.sets, 0)
  // O foco enche primeiro. Ninguém passa do tamanho da sessão, por isso com poucos dias o volume fica menor.
  for (const g of [...focos, ...(Object.keys(BASE) as Grupo[]).filter(g => !focos.includes(g))]) {
    const v = vagas.flatMap((lista, i) => lista.filter(x => x.g === g).map(x => ({ x, i })))
    if (!v.length) continue
    const foco = focos.includes(g), alvo = !foco ? BASE[g] : focos.length > 2 ? FOCO_DIVIDIDO : FOCO
    let soma = v.length * 2
    for (let volta = 0; volta < 3; volta++) for (const { x, i } of v) if (soma < alvo && x.sets < (foco ? 5 : 4) && total(i) < SESSAO) { x.sets++; soma++ }
    series[g] = soma
  }
  sessoes.forEach((s, i) => {
    const destaque = [...new Set(vagas[i]!.map(x => x.g))].filter(g => focos.includes(g)).map(g => NOME_GRUPO[g])
    const id = 'meta-' + s.id
    fichas.push({
      id, name: `${s.nome}${s.detalhe ? ': ' + s.detalhe : ''}`, emoji: s.emoji, prog: 'double',
      note: ['Feita a partir da meta do boneco.', destaque.length ? `Foco: ${destaque.join(' e ')}.` : '', aula.has(pesados[i]!) ? 'Dia de aula: se der, separe a musculação dela por algumas horas.' : ''].filter(Boolean).join(' '),
      ex: vagas[i]!.map(({ id: ex, sets }): RoutineSlot => { const [, reps, repsMin, restSec, note] = BANCO[ex]!; return { id: ex, sets, reps, repsMin, prog: 'double', restSec, note } }),
    })
    semana[pesados[i]!] = id
  })
  const usa = Object.values(semana)
  if (usa.includes(LEVES.core.id)) fichas.push(structuredClone(LEVES.core))
  if (usa.includes(LEVES.leve.id)) fichas.push(structuredClone(LEVES.leve))
  return { focos, secar, fichas, semana, series, dias: { musculacao: musc, pilates: ordenar(dias.pilates), natacao: ordenar(dias.natacao) },
    nado: nadoEm4(metros, secar), pilates: focoDoPilates(focos, secar) }
}

/** Põe o plano na semana. As fichas antigas continuam guardadas, e a semana de antes também. */
export function usarPlano(s: State, p: Plano, d: ISODate = todayISO()): void {
  const e = s as Extras
  // Trocar um plano da meta por outro não apaga a semana que o Aly tinha antes do primeiro.
  if (!e.planoDaMeta || !e.semanaAnterior) {
    e.semanaAnterior = { week: structuredClone(s.week || {}), aulas: { pilates: { ...horarioDe(s, 'pilates').dias }, natacao: { ...horarioDe(s, 'natacao').dias } } }
  }
  s.routines = [...s.routines.filter(r => !r.id.startsWith('meta-')), ...structuredClone(p.fichas)]
  s.week = Object.fromEntries(Object.entries(p.semana).map(([dia, id]) => [dia, [id!]]))
  // Um dia que continua mantém a hora que já tinha.
  for (const { tipo } of AULAS) for (let dia = 0; dia < 7; dia++) {
    const quer = p.dias[tipo].includes(dia)
    if (quer !== diasDe(s, tipo).includes(dia)) marcarDia(s, tipo, dia, quer)
  }
  e.planoDaMeta = { d, nado: p.nado, pilates: p.pilates, focos: p.focos }
}
export function voltarSemana(s: State): void {
  const e = s as Extras, antes = e.semanaAnterior
  if (!antes) return
  s.week = antes.week || {}
  for (const { tipo } of AULAS) for (let dia = 0; dia < 7; dia++) {
    const quer = antes.aulas[tipo][dia] != null
    if (quer !== diasDe(s, tipo).includes(dia)) marcarDia(s, tipo, dia, quer)
  }
  e.planoDaMeta = null
  e.semanaAnterior = null
}

const utc = (d: ISODate) => Date.parse(d + 'T00:00:00Z')
/** Em que semana do plano estamos (1 a 4), e se já passou das quatro. */
export function semanaDoPlano(p: PlanoSalvo, hoje: ISODate = todayISO()): { n: number; acabou: boolean } {
  const n = Math.floor((utc(hoje) - utc(p.d)) / (7 * 86400000)) + 1
  return { n: Math.max(1, Math.min(4, n)), acabou: n > 4 }
}
export interface AulaDoDia { tipo: Aula; nome: string; texto: string }
/** As aulas de um dia da semana, com a hora e, se há plano da meta, o que fazer nelas. */
export function aulasDo(s: State, dia: number, hoje: ISODate = todayISO()): AulaDoDia[] {
  const p = planoSalvo(s), nado = p?.nado[semanaDoPlano(p, hoje).n - 1]
  return AULAS.filter(a => diasDe(s, a.tipo).includes(dia)).map(a => ({
    ...a, texto: [horaEm(s, a.tipo, dia), a.tipo === 'pilates' ? p && 'Foco: ' + p.pilates : nado && `${nado.metros} m: ${nado.texto}`].filter(Boolean).join(' · '),
  }))
}
