// O corpo do boneco: das medidas para as proporções, e a meta desenhada nele. Sem React.
// Os números de referência são as medidas que o desenho original representa: aproximações minhas, não uma norma.
import type { ISODate, State } from '../types/model.ts'
import { todayISO } from '../lib/format.ts'
import { gravarMedidas, medidasDoDia, pontosDe } from './dados.ts'

export type Tipo = 'male' | 'female'
export type Area = 'ombros' | 'peito' | 'braco' | 'cintura' | 'quadril' | 'culote' | 'coxa' | 'panturrilha'
type Ref = Record<Tipo, number>
export interface DefArea { key: Area; nome: string; campos: string[]; ref: Ref; /** onde mora no desenho */ y: Ref; musculo: boolean }

export const AREAS: DefArea[] = [
  { key: 'ombros', nome: 'Ombros', campos: ['shoulders'], ref: { male: 118, female: 102 }, y: { male: 345, female: 325 }, musculo: true },
  { key: 'peito', nome: 'Peito', campos: ['chest'], ref: { male: 100, female: 90 }, y: { male: 395, female: 385 }, musculo: true },
  { key: 'braco', nome: 'Braço', campos: ['upperArmRight', 'upperArmLeft'], ref: { male: 33, female: 28 }, y: { male: 455, female: 435 }, musculo: true },
  { key: 'cintura', nome: 'Cintura', campos: ['waist'], ref: { male: 86, female: 74 }, y: { male: 565, female: 535 }, musculo: false },
  { key: 'quadril', nome: 'Quadril', campos: ['hips'], ref: { male: 98, female: 98 }, y: { male: 680, female: 665 }, musculo: false },
  { key: 'culote', nome: 'Culote', campos: ['culote'], ref: { male: 98, female: 100 }, y: { male: 765, female: 755 }, musculo: false },
  { key: 'coxa', nome: 'Coxa', campos: ['thighRight', 'thighLeft'], ref: { male: 56, female: 56 }, y: { male: 860, female: 850 }, musculo: true },
  { key: 'panturrilha', nome: 'Panturrilha', campos: ['calfRight', 'calfLeft'], ref: { male: 37, female: 36 }, y: { male: 1090, female: 1140 }, musculo: true },
]
export const areaDe = (key: Area) => AREAS.find(a => a.key === key)!

const ALTURA: Ref = { male: 175, female: 162 }
const GORDURA: Ref = { male: 18, female: 26 }
const IMC: Ref = { male: 23, female: 22 }
const FFMI: Ref = { male: 19, female: 15.8 }
/** As diferenças saem 1,5 vez maiores no desenho, senão 2 cm de braço não se veriam. */
export const REALCE = 1.5
const PISO_GORDURA: Ref = { male: 8, female: 16 }
const ATENCAO_GORDURA: Ref = { male: 11, female: 19 }

const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const r1 = (v: number) => Math.round(v * 10) / 10
const media = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length

export interface Meta { d: ISODate; de: Partial<Record<Area, number>> & { gordura?: number }; alvo: Partial<Record<Area, number>>; gordura?: number }
export interface Corpo {
  tipo: Tipo; altura: number; peso: number | null; gordura: number; gorduraMedida: boolean
  /** cm de cada área; a média dos dois lados quando há dois */
  cm: Record<Area, number>
  /** as áreas que têm medida de verdade; as outras são estimadas */
  medidas: Set<Area>
  /** cm dos lados, quando só um muda: [direito, esquerdo] */
  lados: Partial<Record<Area, [number, number]>>
}
type Extras = State & { heightCm?: number | null; body?: string; bonecoEscolhido?: boolean; metaCorpo?: Meta | null }
export const extras = (S: State) => S as Extras

const ultimo = (S: State, key: string) => pontosDe(S, key).at(-1)?.y ?? null

/** O corpo de agora: a última medida de cada área, e uma estimativa onde falta. */
export function corpoDe(S: State): Corpo {
  const E = extras(S)
  const tipo: Tipo = E.body === 'female' ? 'female' : 'male'
  const altura = Number(E.heightCm) || ALTURA[tipo]
  const peso = ultimo(S, 'peso')
  const g = ultimo(S, 'bodyFat')
  const gordura = g ?? GORDURA[tipo]
  // Quanto o corpo todo foge da referência: o volume pelo peso, e o músculo pela massa magra quando há gordura.
  const m2 = (altura / 100) ** 2
  const volume = peso ? limitar(Math.sqrt(peso / m2 / IMC[tipo]), 0.8, 1.5) : 1
  const musculo = peso ? (g == null ? volume : limitar(Math.sqrt(peso * (1 - g / 100) / m2 / FFMI[tipo]), 0.85, 1.25)) : 1
  const sobra = g == null ? 0 : (g - GORDURA[tipo]) / 100
  const estimado: Record<Area, number> = {
    ombros: 0.5 * volume + 0.5 * musculo, peito: 0.5 * volume + 0.5 * musculo, braco: 0.5 * volume + 0.5 * musculo,
    cintura: volume * (1 + sobra * 0.7), quadril: volume * (1 + sobra * 0.25), culote: volume * (1 + sobra * 0.4),
    coxa: 0.7 * volume + 0.3 * musculo, panturrilha: 0.5 + 0.5 * volume,
  }
  const cm = {} as Record<Area, number>, lados: Corpo['lados'] = {}, medidas = new Set<Area>()
  for (const a of AREAS) {
    const v = a.campos.map(c => ultimo(S, c))
    const tem = v.filter((x): x is number => x != null)
    if (tem.length) {
      medidas.add(a.key)
      cm[a.key] = r1(media(tem))
      if (a.campos.length === 2) lados[a.key] = [v[0] ?? tem[0]!, v[1] ?? tem[0]!]
    } else cm[a.key] = r1(a.ref[tipo] * altura / ALTURA[tipo] * estimado[a.key])
  }
  return { tipo, altura, peso: peso ? Number(peso) : null, gordura, gorduraMedida: g != null, cm, medidas, lados }
}

/** Uma cópia do estado com medidas novas nesse dia, para ver o corpo antes de salvar. */
export function comMedidas(S: State, novas: Record<string, number>, d: ISODate = todayISO()): State {
  if (!Object.keys(novas).length) return S
  const s = { ...S, bodyweight: structuredClone(S.bodyweight), measurements: structuredClone(S.measurements) }
  gravarMedidas(s, d, { ...medidasDoDia(s, d), ...novas })
  return s
}

/** O valor de um campo (peso, bodyFat, waist, upperArmLeft...) ou de uma área no corpo, medido ou estimado. */
export function valorDe(c: Corpo, key: string): number | null {
  if (key === 'peso') return c.peso
  if (key === 'bodyFat' || key === 'gordura') return c.gordura
  const a = AREAS.find(x => x.key === key || x.campos.includes(key))
  if (!a) return null
  const i = a.campos.indexOf(key)
  return i >= 0 && c.lados[a.key] ? c.lados[a.key]![i]! : c.cm[a.key]
}

/** Um valor que só pode ser erro de digitação, como 350 no lugar de 35. */
export function foraDaFaixa(key: string, v: number): boolean {
  const [a, b] = key === 'peso' ? [30, 300] : key === 'bodyFat' ? [2, 70] : [10, 250]
  return v < a! || v > b!
}

/** O corpo da meta: o de agora com as áreas desenhadas no lugar. */
export function corpoDaMeta(agora: Corpo, meta: Pick<Meta, 'alvo' | 'gordura'>): Corpo {
  const lados = { ...agora.lados }
  for (const k of Object.keys(meta.alvo) as Area[]) delete lados[k]
  return { ...agora, cm: { ...agora.cm, ...meta.alvo }, lados, gordura: meta.gordura ?? agora.gordura }
}

/* ---------- as proporções e o desenho ---------- */

const razao = (c: Corpo, a: DefArea, cm: number) => limitar(1 + REALCE * (cm / (a.ref[c.tipo] * c.altura / ALTURA[c.tipo]) - 1), 0.6, 1.9)

type Curva = [number, number][]
/** Passa pelos pontos sem quina. */
export function curva(c: Curva, y: number): number {
  if (y <= c[0]![0]) return c[0]![1]
  for (let i = 1; i < c.length; i++) {
    const [y1, v1] = c[i]!, [y0, v0] = c[i - 1]!
    if (y <= y1) { const t = (y - y0) / (y1 - y0); return v0 + (v1 - v0) * t * t * (3 - 2 * t) }
  }
  return c[c.length - 1]![1]
}

// As bordas do desenho original, em distância do meio do corpo (medidas nos próprios contornos).
interface Desenho { cx: { front: number; back: number }; tronco: Curva; vao: Curva; eixo: Curva; dentro: Curva; fora: Curva; marcos: Record<string, number> }
const DESENHO: Record<Tipo, Desenho> = {
  male: {
    cx: { front: 364.1, back: 1083.5 },
    tronco: [[300, 80], [345, 108], [440, 109], [520, 95], [640, 97], [720, 118], [800, 123], [880, 116], [960, 102], [1080, 113], [1200, 98], [1320, 119]],
    vao: [[720, 0], [800, 11], [880, 28], [960, 40], [1080, 40], [1200, 58], [1320, 56]],
    eixo: [[320, 125], [400, 145], [480, 156], [560, 188], [640, 212], [690, 232]],
    dentro: [[320, 92], [360, 116], [440, 118], [480, 129], [560, 152], [640, 188], [690, 208]],
    fora: [[320, 161], [360, 170], [440, 181], [480, 184], [560, 219], [640, 235], [690, 250]],
    marcos: { ombro: 340, peito: 395, cintura: 565, quadril: 685, culote: 765, coxa: 860, joelho: 965, panturrilha: 1090, tornozelo: 1230 },
  },
  female: {
    cx: { front: 320.4, back: 1142.7 },
    tronco: [[280, 76], [340, 90], [400, 105], [470, 95], [530, 80], [600, 98], [680, 120], [760, 126], [840, 119], [920, 100], [1000, 81], [1140, 93], [1280, 62], [1400, 85]],
    vao: [[720, 0], [800, 11], [880, 18], [1000, 30], [1140, 17], [1280, 32], [1400, 27]],
    eixo: [[290, 107], [340, 122], [400, 138], [480, 150], [560, 186], [640, 232]],
    dentro: [[290, 84], [340, 92], [400, 114], [480, 124], [560, 154], [640, 215]],
    fora: [[290, 131], [340, 153], [400, 161], [480, 172], [560, 218], [640, 250]],
    marcos: { ombro: 320, peito: 385, cintura: 535, quadril: 665, culote: 755, coxa: 850, joelho: 985, panturrilha: 1140, tornozelo: 1290 },
  },
}
export const BRACO = new Set(['biceps', 'triceps', 'forearm', 'hands', 'front-delts', 'side-delts', 'rear-delts'])
export const CABECA = new Set(['head', 'hair', 'neck'])

export interface Molde {
  /** move um ponto do desenho original */
  ponto(musculo: string, x: number, y: number): [number, number]
  /** onde fica a borda de cada área: [distância do meio, altura] */
  borda(key: Area, lado: 1 | -1): [number, number]
  cx: number
}

/** A regra que leva o desenho original ao corpo pedido, numa das vistas. */
export function moldar(c: Corpo, vista: 'front' | 'back'): Molde {
  const D = DESENHO[c.tipo], M = D.marcos, cx = D.cx[vista]
  const lado = (s: 1 | -1) => {
    // De frente, a direita do corpo está à esquerda da tela; de costas, ao contrário.
    const direito = (vista === 'front') === (s < 0)
    const k = (key: Area) => { const a = areaDe(key), l = c.lados[key]; return razao(c, a, l ? l[direito ? 0 : 1] : c.cm[key]) }
    const [om, pe, br, ci, qu, cu, co, pa] = (['ombros', 'peito', 'braco', 'cintura', 'quadril', 'culote', 'coxa', 'panturrilha'] as Area[]).map(k) as [number, number, number, number, number, number, number, number]
    const parte = (v: number, p: number) => 1 + (v - 1) * p
    const kT: Curva = [[M.ombro! - 60, parte(om, 0.3)], [M.ombro!, (om + pe) / 2], [M.peito!, pe], [M.cintura!, ci], [M.quadril!, qu], [M.culote!, cu], [M.coxa!, co],
      [M.joelho!, parte(co, 0.35)], [M.panturrilha!, pa], [M.tornozelo!, parte(pa, 0.12)], [M.tornozelo! + 70, 1]]
    // Tronco e pernas: a largura muda e o vão entre as pernas só fecha até a metade.
    const tronco = (dist: number, y: number) => {
      const i = curva(D.vao, y), larg = curva(D.tronco, y) - i, kk = curva(kT, y)
      const i2 = Math.max(i * 0.5, i - (kk - 1) * larg * 0.35)
      return dist < i ? dist * (i ? i2 / i : 1) : i2 + (dist - i) * kk
    }
    const kB: Curva = [[M.ombro! - 30, (om + br) / 2], [M.ombro! + 30, (om + br) / 2], [M.peito! + 40, br], [M.cintura! - 60, parte(br, 0.8)], [M.cintura! + 10, parte(br, 0.6)], [M.quadril!, 1]]
    const noBraco = (dist: number, y: number) => { const e = curva(D.eixo, y); return e + (dist - e) * curva(kB, y) }
    // O braço inteiro anda para o lado: acompanha o ombro e nunca entra no tronco.
    let anda = (om - 1) * curva(D.eixo, M.ombro!)
    for (let y = M.ombro! + 20; y <= M.quadril! + 90; y += 15) {
      const vao = Math.min(6, curva(D.dentro, y) - curva(D.tronco, y))
      anda = Math.max(anda, tronco(curva(D.tronco, y), y) + vao - noBraco(curva(D.dentro, y), y))
    }
    return { tronco, braco: (dist: number, y: number) => noBraco(dist, y) + anda }
  }
  const L = { '1': lado(1), '-1': lado(-1) }
  return {
    cx,
    ponto(musculo, x, y) {
      if (CABECA.has(musculo)) return [x, y]
      const s = x < cx ? -1 : 1, dist = Math.abs(x - cx)
      return [cx + s * L[s][BRACO.has(musculo) ? 'braco' : 'tronco'](dist, y), y]
    },
    borda(key, s) {
      const y = areaDe(key).y[c.tipo]
      return key === 'ombros' || key === 'braco' ? [L[s].braco(curva(D.fora, y), y), y] : [L[s].tronco(curva(D.tronco, y), y), y]
    },
  }
}
/** A gordura no desenho: a camada por cima dos músculos e o quanto eles aparecem. */
export function pele(c: Corpo): { camada: number; nitidez: number } {
  const extra = c.gordura - (c.tipo === 'male' ? 9 : 17)
  return { camada: limitar(5 + extra * 0.95, 4, 38), nitidez: limitar(1 - extra / 42, 0.42, 1) }
}

/* ---------- a meta ---------- */

/** Até onde a meta vai: mudanças de até 20% por vez, e nunca uma cintura abaixo do saudável para a altura. */
export function limites(c: Corpo, key: Area): [number, number] {
  const v = c.cm[key]
  let min = v * 0.8
  // NICE NG246: cintura de 0,4 a 0,49 da altura é a faixa saudável. Quem já está abaixo não desce mais.
  if (key === 'cintura') min = Math.max(min, Math.min(v, c.altura * 0.4))
  return [Math.ceil(min * 2) / 2 > v ? v : Math.ceil(min * 2) / 2, Math.floor(v * 1.2 * 2) / 2]
}
export const limitesGordura = (c: Corpo): [number, number] => [Math.min(c.gordura, PISO_GORDURA[c.tipo]), Math.max(c.gordura, 45)]
export const prender = (v: number, [a, b]: [number, number]) => limitar(Math.round(v * 2) / 2, a, b)

export interface Mudanca { key: Area | 'gordura'; nome: string; de: number; para: number; dif: number; unidade: string; medida: boolean }
/** O que falta de agora até a meta. */
export function mudancas(agora: Corpo, meta: Pick<Meta, 'alvo' | 'gordura'>): Mudanca[] {
  const out: Mudanca[] = AREAS.flatMap(a => {
    const para = meta.alvo[a.key]
    return para == null ? [] : [{ key: a.key, nome: a.nome, de: agora.cm[a.key], para, dif: r1(para - agora.cm[a.key]), unidade: 'cm', medida: agora.medidas.has(a.key) }]
  })
  if (meta.gordura != null) out.push({ key: 'gordura', nome: 'Gordura', de: agora.gordura, para: meta.gordura, dif: r1(meta.gordura - agora.gordura), unidade: '%', medida: agora.gorduraMedida })
  return out
}
const DIMINUI_COM_GORDURA = new Set(['cintura', 'quadril', 'culote', 'gordura'])
/** A meta pede perder gordura? Um corpo só emagrece por inteiro, então basta uma área. */
export const pedeSecar = (m: Mudanca[]) => m.some(x => DIMINUI_COM_GORDURA.has(x.key) && x.dif <= -0.5)

const pt = (v: number) => String(r1(v)).replace('.', ',')
/** O que o Aly precisa saber antes de aceitar a própria meta. Vazio quando não há nada a dizer. */
export function avisos(agora: Corpo, meta: Pick<Meta, 'alvo' | 'gordura'>): string[] {
  const m = mudancas(agora, meta), out: string[] = []
  if (pedeSecar(m)) out.push('Exercício não tira gordura de uma área escolhida, como o culote ou a cintura. Ela sai do corpo todo, em ordem que varia de pessoa para pessoa, e a alimentação pesa muito nisso.')
  for (const x of m) {
    if (x.key === 'gordura') continue
    const musc = areaDe(x.key).musculo
    if (x.dif > 0 && x.dif / x.de > 0.08) out.push(`${x.nome}: ${pt(x.dif)} cm a mais é uma mudança grande. Uma primeira etapa de ${pt(Math.max(0.5, Math.round(x.de * 0.04 * 2) / 2))} cm fica mais fácil de acompanhar.`)
    else if (x.dif < 0 && -x.dif / x.de > 0.1) out.push(`${x.nome}: ${pt(-x.dif)} cm a menos é muita coisa. Divida em etapas.`)
    if (musc && x.dif <= -1) out.push(`${x.nome}: o plano não treina para perder músculo. Se essa medida cair, será pela gordura.`)
  }
  const g = m.find(x => x.key === 'gordura')
  if (g && g.dif < 0) {
    if (g.para < ATENCAO_GORDURA[agora.tipo]) out.push(`${pt(g.para)}% de gordura é um nível de atleta, difícil de manter e que pode afetar a saúde. Fale com um nutricionista ou médico antes.`)
    else if (g.dif <= -6) out.push(`Baixar ${pt(-g.dif)} pontos de gordura pede tempo. Divida em etapas e, se puder, tenha um nutricionista junto.`)
    if (agora.peso && agora.gorduraMedida) {
      const peso = agora.peso * (1 - agora.gordura / 100) / (1 - g.para / 100)
      if (peso / (agora.altura / 100) ** 2 < 18.5) out.push('Com a sua massa magra de hoje, essa gordura deixaria o peso abaixo do saudável para a altura. Fale com um nutricionista ou médico antes.')
    }
  }
  return out
}

/** Guarda a meta com o retrato do dia, para medir o caminho depois. Áreas que voltaram ao valor de agora saem. */
export function montarMeta(agora: Corpo, alvo: Meta['alvo'], gordura: number | undefined, d: ISODate = todayISO()): Meta | null {
  const a: Meta['alvo'] = {}, de: Meta['de'] = {}
  for (const x of AREAS) {
    const v = alvo[x.key]
    if (v != null && Math.abs(v - agora.cm[x.key]) >= 0.3) { a[x.key] = v; de[x.key] = agora.cm[x.key] }
  }
  const g = gordura != null && Math.abs(gordura - agora.gordura) >= 0.3 ? gordura : undefined
  if (g != null) de.gordura = agora.gordura
  return Object.keys(a).length || g != null ? { d, de, alvo: a, ...(g != null ? { gordura: g } : {}) } : null
}
