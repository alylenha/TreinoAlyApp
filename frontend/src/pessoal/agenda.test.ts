import { describe, expect, it } from 'vitest'
import { assinatura, corpoDo, diasDe, eventosDa, horaEm, marcarDia, mudarHora, mudarHoraDoDia, mudarMinutos, passos, resumo, type NaAgenda } from './agenda.ts'
import type { State } from '../types/model.ts'

const estado = () => ({
  week: { 1: ['a'], 3: 'b', 5: ['a', 'b', 'sumiu'] },
  routines: [{ id: 'a', name: 'Empurrar: peito', ex: [{ id: '0025', sets: 3, reps: 12, repsMin: 8 }] }, { id: 'b', name: 'Core', ex: [] }],
}) as unknown as State
const nome = () => 'Supino'
const agora = new Date(2026, 11, 29, 15, 0)   // terça
const naAgenda = (S: State, quando = agora): NaAgenda[] => eventosDa(S, nome).map((e, i) => {
  const c = corpoDo(e, quando, 'America/Sao_Paulo')
  return { id: 'g' + i, start: c.start, extendedProperties: c.extendedProperties }
})

describe('horários', () => {
  it('tira os dias da musculação do plano, e só vira evento com hora', () => {
    const S = estado()
    expect(diasDe(S, 'treino')).toEqual([1, 3, 5])
    expect(eventosDa(S, nome)).toEqual([])
    expect(resumo(S, 'treino')).toBe('Falta escolher o horário')
    mudarHora(S, 'treino', '06:30')
    expect(resumo(S, 'treino')).toBe('seg, qua e sex às 06:30')
    expect(eventosDa(S, nome).map(e => [e.chave, e.titulo])).toEqual([['treino-1', 'Empurrar: peito'], ['treino-3', 'Core'], ['treino-5', 'Empurrar: peito + Core']])
    expect(eventosDa(S, nome)[0]!.texto).toBe('• Supino: 3 × 8 a 12')
  })
  it('aceita outra hora num dia, e a igual à de sempre volta a segui-la', () => {
    const S = estado()
    mudarHora(S, 'treino', '06:30'); mudarHoraDoDia(S, 'treino', 3, '18:00')
    expect(resumo(S, 'treino')).toBe('seg 06:30, qua 18:00, sex 06:30')
    mudarHoraDoDia(S, 'treino', 3, '06:30'); mudarHora(S, 'treino', '07:00')
    expect(horaEm(S, 'treino', 3)).toBe('07:00')
  })
  it('marca e desmarca os dias das aulas; a primeira hora vale para todos', () => {
    const S = estado()
    marcarDia(S, 'natacao', 2, true); marcarDia(S, 'natacao', 4, true)
    mudarHoraDoDia(S, 'natacao', 2, '19:00')
    expect(horaEm(S, 'natacao', 4)).toBe('19:00')
    marcarDia(S, 'natacao', 4, false)
    expect(eventosDa(S, nome).map(e => e.titulo)).toEqual(['Natação'])
  })
})

describe('agenda', () => {
  it('começa na próxima vez do dia, hoje incluído, e passa da meia-noite', () => {
    const S = estado()
    marcarDia(S, 'pilates', 2, true); marcarDia(S, 'pilates', 1, true); mudarHora(S, 'pilates', '23:30')
    const [seg, ter] = eventosDa(S, nome).map(e => corpoDo(e, agora, 'America/Sao_Paulo'))
    expect(seg!.start.dateTime).toBe('2027-01-04T23:30:00')
    expect(ter!.start.dateTime).toBe('2026-12-29T23:30:00')
    expect(ter!.end.dateTime).toBe('2026-12-30T00:30:00')
  })
  it('não faz nada quando a agenda já está igual', () => {
    const S = estado()
    mudarHora(S, 'treino', '06:30')
    expect(passos(eventosDa(S, nome), naAgenda(S), agora)).toEqual([])
  })
  it('apaga a série que não começou e encerra a que já aconteceu', () => {
    const S = estado()
    mudarHora(S, 'treino', '06:30')
    const futura = naAgenda(S), antiga = naAgenda(S, new Date(2026, 11, 1, 12))
    const antes = assinatura(eventosDa(S, nome))
    mudarMinutos(S, 'treino', 90)
    expect(assinatura(eventosDa(S, nome))).not.toBe(antes)
    expect(passos(eventosDa(S, nome), futura, agora).map(p => p.faz)).toEqual(['criar', 'criar', 'criar', 'apagar', 'apagar', 'apagar'])
    const p = passos([], antiga, agora)
    expect(p.map(x => x.faz)).toEqual(['encerrar', 'encerrar', 'encerrar'])
    const fim = new Date(2026, 11, 28, 23, 59, 59).toISOString().replace(/[-:]|\.\d+/g, '')
    expect(p[0]).toMatchObject({ corpo: { recurrence: ['RRULE:FREQ=WEEKLY;UNTIL=' + fim], extendedProperties: { private: { valendo: '0' } } } })
  })
  it('tira a repetida e não toca no que não é do app, no já encerrado nem no dia mudado à mão', () => {
    const S = estado()
    mudarHora(S, 'treino', '06:30')
    const [um, ...resto] = naAgenda(S)
    const priv = um!.extendedProperties!.private!
    const extra: NaAgenda[] = [{ ...um!, id: 'repetida' }, { id: 'alheio', start: um!.start },
      { ...um!, id: 'fim', extendedProperties: { private: { ...priv, valendo: '0' } } }, { ...um!, id: 'um-dia', recurringEventId: um!.id }]
    expect(passos(eventosDa(S, nome), [um!, ...resto, ...extra], agora)).toEqual([{ faz: 'apagar', id: 'repetida' }])
  })
})
