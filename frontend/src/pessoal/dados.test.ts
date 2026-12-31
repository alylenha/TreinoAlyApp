import { describe, expect, it } from 'vitest'
import { ajustar, alternarSerie, dentes, frequencia, giro, limitesDoPeriodo, passoDe, relogio, gravarMedidas, historico, medidasDoDia, moverNaSemana, mudarSerie, partesDoNome, pontosDe, quadroDeMedidas, textoDaSerie, textoDasSeries, textoDoPlano, valorDaSerie } from './dados.ts'
import { makeSideSet } from '../lib/workout-model.ts'
import { withActivity } from '../lib/activities.js'
import type { Entry, SetRow, State } from '../types/model.ts'

const estado = (x: object = {}) => ({ unit: 'kg', workouts: [], bodyweight: [], measurements: [], activities: [], ...x }) as unknown as State
const exercicio = (...sets: object[]) => ({ id: '0025', sets }) as unknown as Entry

describe('séries', () => {
  it('marca e desmarca, com a hora só enquanto está feita', () => {
    const feita = alternarSerie({ w: 60, r: 8, done: false } as SetRow, 1000)
    expect(feita).toMatchObject({ done: true, at: 1000 })
    expect(alternarSerie(feita)).toEqual({ w: 60, r: 8, done: false })
  })

  it('por lado: um toque marca os dois, e o número digitado é o de um lado', () => {
    const e = exercicio(makeSideSet({ w: 0, r: 20, done: false } as SetRow))
    expect(valorDaSerie(e.sets[0]!, 'r')).toBe(10)
    mudarSerie(e, 0, 'r', 12)
    expect(e.sets[0]!.r).toBe(24)
    const s = alternarSerie(e.sets[0]!)
    expect(s.done).toBe(true)
    expect((s.sides as unknown as Record<string, SetRow>).R!.done).toBe(true)
  })

  it('a carga nova segue para as séries de baixo, menos as já feitas ou com outra carga', () => {
    const e = exercicio({ w: 50, r: 8, done: false }, { w: 50, r: 8, done: false }, { w: 40, r: 8, done: false })
    mudarSerie(e, 0, 'w', 60)
    expect(e.sets.map(s => s.w)).toEqual([60, 60, 40])
    const f = exercicio({ w: 50, r: 8, done: false }, { w: 50, r: 8, done: true })
    mudarSerie(f, 0, 'w', 60)
    expect(f.sets.map(s => s.w)).toEqual([60, 50])
  })

  it('escreve séries e planos', () => {
    expect(textoDaSerie({ w: 62.5, r: 8 } as SetRow)).toBe('62,5 kg × 8')
    expect(textoDaSerie({ sec: 90 } as SetRow)).toBe('1:30')
    expect(textoDasSeries([{ w: 60, r: 8, done: true }, { w: 60, r: 8, done: true }, { w: 60, r: 7, done: true }, { w: 60, r: 6, done: false }] as SetRow[])).toBe('2 × 60 kg × 8, 60 kg × 7')
    expect(textoDoPlano({ sets: 3, reps: 12, repsMin: 8 })).toBe('3 × 8 a 12')
    expect(textoDoPlano({ sets: 2, reps: 20, side: true })).toBe('2 × 10 por lado')
    expect(textoDoPlano({ sets: 2, sec: 30, mode: 'time', side: true })).toBe('2 × 30 s por lado')
  })
})

describe('medidas', () => {
  it('grava, corrige e apaga sem mexer no que a tela não mostra', () => {
    const S = estado({ measurements: [{ d: '2026-12-29', t: 1, neck: 38, waist: 90 }] })
    gravarMedidas(S, '2026-12-29', { ...medidasDoDia(S, '2026-12-29'), peso: 80, bodyFat: 20, waist: 85.5 })
    expect(medidasDoDia(S, '2026-12-29')).toMatchObject({ peso: 80, bodyFat: 20, waist: 85.5 })
    expect((S.measurements as unknown as { neck: number }[])[0]!.neck).toBe(38)
    expect(pontosDe(S, 'magra').map(p => p.y)).toEqual([64])
    gravarMedidas(S, '2026-12-29', {})
    expect(S.bodyweight).toEqual([])
    expect((S.measurements as unknown as { neck: number }[])[0]!.neck).toBe(38)
  })

  it('um dia esvaziado some, e o quadro mostra a mudança', () => {
    const S = estado()
    gravarMedidas(S, '2026-12-01', { waist: 90 })
    gravarMedidas(S, '2026-12-29', { waist: 88.5 })
    expect(quadroDeMedidas(S)).toMatchObject([{ key: 'waist', valor: 88.5, muda: -1.5 }])
    gravarMedidas(S, '2026-12-01', {})
    expect(S.measurements).toHaveLength(1)
  })
})

it('histórico: a natação guarda cada piscina de 25 m, e o mais novo vem primeiro', () => {
  const S = estado({ workouts: [{ id: 'a', d: '2026-12-28', name: 'Pernas', entries: [{ id: '0025', sets: [{ done: true }, { done: false }] }] }] })
  S.activities = withActivity(undefined, 'n', { d: '2026-12-29', sport: 'swim', min: 45, km: 0.775, src: 'manual' }) as State['activities']
  expect(historico(S).map(f => [f.nome, f.detalhe])).toEqual([['Natação', '45 min · 775 m'], ['Pernas', '1 série']])
})

describe('cronômetro circular', () => {
  it('gira pelo caminho mais curto, também ao cruzar a meia volta', () => {
    expect(giro(10, 25)).toBe(15)
    expect(giro(179, -179)).toBe(2)
    expect(giro(-179, 179)).toBe(-2)
  })
  it('só um clique inteiro muda o valor, para os dois lados', () => {
    expect([14, 15, 44, -14, -15, -31].map(dentes)).toEqual([0, 1, 2, 0, -1, -2])
  })
  it('a carga anda no passo do exercício e para no zero; as repetições param em 1', () => {
    expect(ajustar(60, 2, passoDe('w', 2.5), 'w')).toBe(65)
    expect(ajustar(2.5, -3, 2.5, 'w')).toBe(0)
    expect(ajustar(2, -5, passoDe('r', 2.5), 'r')).toBe(1)
    expect(ajustar(null, 1, 2.5, 'w')).toBe(2.5)
  })
  it('escreve minutos e segundos', () => { expect([0, 9, 75].map(relogio)).toEqual(['0:00', '0:09', '1:15']) })
})

describe('semana', () => {
  it('leva a ficha de um dia para outro e guarda as outras do dia', () => {
    const week = { 1: ['a', 'b'], 2: 'c' }
    moverNaSemana(week, 'a', 1, 2)
    expect(week).toEqual({ 1: ['b'], 2: ['c', 'a'] })
    moverNaSemana(week, 'b', 1, 5)
    expect(week).toEqual({ 2: ['c', 'a'], 5: ['b'] })
  })
  it('não repete no mesmo dia, e soltar onde estava não muda nada', () => {
    const week = { 1: ['a'], 2: ['b', 'a'] }
    moverNaSemana(week, 'a', 2, 2)
    expect(week).toEqual({ 1: ['a'], 2: ['b', 'a'] })
    moverNaSemana(week, 'a', 1, 2)
    expect(week).toEqual({ 2: ['b', 'a'] })
  })
  it('só coloca ou só tira', () => {
    const week = {}
    moverNaSemana(week, 'a', null, 0)
    expect(week).toEqual({ 0: ['a'] })
    moverNaSemana(week, 'a', 0, null)
    expect(week).toEqual({})
  })
})

it('nome da ficha: separa o detalhe depois dos dois-pontos', () => {
  expect(['Pernas 1: quadríceps', 'Core leve', 'Treino: '].map(partesDoNome)).toEqual([['Pernas 1', 'quadríceps'], ['Core leve', ''], ['Treino: ', '']])
})

describe('frequência', () => {
  it('90 dias terminam hoje; mês e ano vão do primeiro ao último dia, também nos anteriores', () => {
    const l = (...x: Parameters<typeof limitesDoPeriodo>) => { const { de, ate } = limitesDoPeriodo(...x); return [de, ate, frequencia([], de, ate).length] }
    expect(l('90', '2026-12-31')).toEqual(['2026-10-03', '2026-12-31', 90])
    expect(l('mes', '2026-12-31')).toEqual(['2026-12-01', '2026-12-31', 31])
    expect(l('mes', '2027-01-31', 11)).toEqual(['2026-02-01', '2026-02-28', 28])
    expect(l('ano', '2026-12-31')).toEqual(['2026-01-01', '2026-12-31', 365])
    expect(l('ano', '2029-03-10', 1)).toEqual(['2028-01-01', '2028-12-31', 366])
  })
  it('conta musculação, pilates e natação, junta o que foi no mesmo dia e ignora o que está fora', () => {
    const S = estado({
      workouts: [{ id: 'w', d: '2026-12-30', name: 'Pernas', entries: [] }, { id: 'v', d: '2026-11-30', name: 'Antigo', entries: [] }],
      activities: withActivity(withActivity({}, 'a', { d: '2026-12-30', sport: 'swim', min: 30 }), 'b', { d: '2026-12-31', sport: 'yoga', min: 50, title: 'Pilates' }),
    })
    const feitos = frequencia(historico(S), '2026-12-01', '2026-12-31').filter(x => x.feitos.length)
    expect(feitos.map(x => [x.d, [...x.feitos].sort()])).toEqual([['2026-12-30', ['Natação', 'Pernas']], ['2026-12-31', ['Pilates']]])
  })
})
