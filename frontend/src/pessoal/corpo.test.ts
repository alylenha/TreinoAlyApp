import { describe, expect, it } from 'vitest'
import PATHS from '../lib/body-paths.js'
import type { State } from '../types/model.ts'
import { EXIDX } from '../lib/exercises.ts'
import { escrever, lerContorno } from './forma.ts'
import { AREAS, avisos, comMedidas, corpoDaMeta, corpoDe, foraDaFaixa, limites, moldar, montarMeta, mudancas, pele, prender, valorDe, type Area, type Corpo } from './corpo.ts'
import { CAMPOS, gravarMedidas, pontosDe } from './dados.ts'
import { aulasDo, BANCO, diasIniciais, focosDa, metrosDeAgora, montarPlano, nadoEm4, planoSalvo, semanaDoPlano, usarPlano, voltarSemana } from './planoDaMeta.ts'

const estado = (x: object = {}) => ({ unit: 'kg', body: 'male', heightCm: 175, workouts: [], routines: [], week: {}, bodyweight: [], measurements: [], activities: {}, ...x }) as unknown as State
const medido = (m: object, x: object = {}) => { const S = estado(x); gravarMedidas(S, '2026-12-29', m as Record<string, number>); return S }
const DIAS = { musculacao: [1, 2, 3, 4, 5, 6], pilates: [1, 3, 5], natacao: [1, 3, 5] }

describe('contornos', () => {
  it('lê todos os do desenho original e os escreve no mesmo lugar', () => {
    let n = 0
    for (const vistas of Object.values(PATHS)) for (const v of Object.values(vistas)) {
      const [x0, y0, w, h] = v.vb.split(' ').map(Number) as [number, number, number, number]
      for (const lista of Object.values(v.p) as string[][]) for (const d of lista) {
        for (const s of lerContorno(d)) for (const [x, y] of s.p) {
          expect(x).toBeGreaterThan(x0 - 30); expect(x).toBeLessThan(x0 + w + 30)
          expect(y).toBeGreaterThan(y0 - 30); expect(y).toBeLessThan(y0 + h + 30)
        }
        n++
      }
    }
    expect(n).toBeGreaterThan(300)
  })
  it('entende comandos relativos e as bandeiras coladas do arco', () => {
    expect(escrever(lerContorno('m10 10l5 0h5v5a2 2 0 01.5.5z'), (x, y) => [x, y])).toBe('M10 10L15 10L20 10L20 15A2 2 0 0 1 20.5 15.5Z')
  })
})

describe('o boneco', () => {
  const fora = (c: Corpo, a: Area, s: 1 | -1 = 1) => moldar(c, 'front').borda(a, s)[0]
  it('a medida nova alarga só a área dela', () => {
    const base = { shoulders: 118, chest: 100, waist: 86, hips: 98, culote: 98, upperArmRight: 33, upperArmLeft: 33, thighRight: 56, thighLeft: 56, calfRight: 37, calfLeft: 37 }
    const a = corpoDe(medido(base)), b = corpoDe(medido({ ...base, culote: 106 }))
    expect(fora(b, 'culote')).toBeGreaterThan(fora(a, 'culote') + 8)
    expect(fora(b, 'peito')).toBe(fora(a, 'peito'))
    expect(fora(b, 'panturrilha')).toBe(fora(a, 'panturrilha'))
  })
  it('um braço maior que o outro aparece do lado certo, de frente e de costas', () => {
    const c = corpoDe(medido({ upperArmRight: 40, upperArmLeft: 33 }))
    const f = moldar(c, 'front'), t = moldar(c, 'back')
    expect(f.borda('braco', -1)[0]).toBeGreaterThan(f.borda('braco', 1)[0])
    expect(t.borda('braco', 1)[0]).toBeGreaterThan(t.borda('braco', -1)[0])
  })
  it('sem circunferências, peso e gordura já mudam a forma, e a massa magra conta', () => {
    const leve = corpoDe(medido({ peso: 70, bodyFat: 15 })), pesado = corpoDe(medido({ peso: 95, bodyFat: 32 })), forte = corpoDe(medido({ peso: 95, bodyFat: 12 }))
    expect(pesado.cm.cintura).toBeGreaterThan(leve.cm.cintura)
    expect(pele(pesado).camada).toBeGreaterThan(pele(leve).camada)
    expect(forte.cm.braco).toBeGreaterThan(pesado.cm.braco)
    expect(forte.cm.cintura).toBeLessThan(pesado.cm.cintura)
    expect(leve.medidas.size).toBe(0)
  })
  it('o braço nunca entra no tronco', () => {
    for (const body of ['male', 'female']) for (const chest of [80, 100, 130]) for (const waist of [65, 90, 125]) {
      const c = corpoDe(medido({ chest, waist, upperArmRight: 40, upperArmLeft: 25 }, { body }))
      for (const s of [1, -1] as const) expect(moldar(c, 'front').borda('braco', s)[0]).toBeGreaterThan(moldar(c, 'front').borda('peito', s)[0])
    }
  })
})

describe('a meta', () => {
  const agora = corpoDe(medido({ peso: 80, bodyFat: 22, waist: 92, hips: 100, culote: 102, upperArmRight: 34, upperArmLeft: 33, chest: 100 }))
  it('guarda só o que mudou, com o valor de partida', () => {
    const m = montarMeta(agora, { braco: 36, cintura: 92 }, 22, '2026-12-29')!
    expect(m).toEqual({ d: '2026-12-29', de: { braco: 33.5 }, alvo: { braco: 36 } })
    expect(montarMeta(agora, {}, undefined)).toBeNull()
    expect(corpoDaMeta(agora, m).lados.braco).toBeUndefined()
    expect(mudancas(agora, m)).toMatchObject([{ nome: 'Braço', dif: 2.5, medida: true }])
  })
  it('a cintura não desce abaixo de 40% da altura, nem força quem já está abaixo a subir', () => {
    expect(limites(agora, 'cintura')[0]).toBeGreaterThanOrEqual(70)
    const magro = corpoDe(medido({ waist: 66 }))
    expect(prender(50, limites(magro, 'cintura'))).toBe(66)
  })
  it('todo limite contém o valor de agora', () => {
    for (const w of [66.3, 80.2, 101.7]) { const c = corpoDe(medido({ waist: w })); for (const a of AREAS) { const [x, y] = limites(c, a.key); expect(x).toBeLessThanOrEqual(c.cm[a.key]); expect(y).toBeGreaterThanOrEqual(c.cm[a.key]) } }
  })
  it('avisa que não se tira gordura de um lugar só, e quando a meta é exagerada', () => {
    expect(avisos(agora, { alvo: { culote: 98 } }).join()).toContain('Exercício não tira gordura de uma área escolhida')
    expect(avisos(agora, { alvo: { braco: 34.5 } })).toEqual([])
    expect(avisos(agora, { alvo: { braco: 38 } }).join()).toContain('mudança grande')
    expect(avisos(agora, { alvo: {}, gordura: 9 }).join()).toContain('nutricionista ou médico')
  })
})

describe('o plano da meta', () => {
  const agora = corpoDe(medido({ peso: 80, bodyFat: 22 }))
  const mais = (a: Area, cm = 2) => ({ [a]: agora.cm[a] + cm })
  it('o banco só tem exercícios que existem no catálogo', () => { for (const id of [...Object.keys(BANCO), '0276', '1202', '1470', '0828', '1241', '0463']) expect(EXIDX[id], id).toBeTruthy() })
  it('dá mais séries ao que a meta pede para crescer', () => {
    const p = montarPlano(agora, { alvo: mais('peito') }, DIAS, 600), q = montarPlano(agora, { alvo: { cintura: agora.cm.cintura - 4 } }, DIAS, 600)
    expect(p.focos).toEqual(['peito'])
    expect(p.series.peito).toBeGreaterThanOrEqual(12)
    expect(p.series.peito).toBeGreaterThan(q.series.peito!)
    expect(q).toMatchObject({ focos: [], secar: true })
  })
  it('a área que mais cresce vem primeiro', () => { expect(focosDa(agora, { alvo: { ...mais('peito', 1), ...mais('panturrilha', 2) } })[0]).toBe('panturrilha') })
  it('qualquer meta e qualquer número de dias dão sessões que cabem no dia', () => {
    for (let n = 1; n <= 7; n++) for (const a of [...AREAS.map(x => mais(x.key)), Object.assign({}, ...AREAS.map(x => mais(x.key)))]) {
      const musculacao = [1, 2, 3, 4, 5, 6, 0].slice(0, n)
      const p = montarPlano(agora, { alvo: a }, { ...DIAS, musculacao }, 600)
      expect(Object.keys(p.semana).map(Number).sort()).toEqual([...musculacao].sort())
      for (const id of Object.values(p.semana)) expect(p.fichas.some(f => f.id === id)).toBe(true)
      expect(new Set(p.fichas.map(f => f.id)).size).toBe(p.fichas.length)
      for (const f of p.fichas) { const s = f.ex.reduce((t, e) => t + e.sets!, 0); expect(s, `${n} dias, ${f.name}, ${JSON.stringify(a)}`).toBeLessThanOrEqual(21); expect(new Set(f.ex.map(e => e.id)).size).toBe(f.ex.length) }
      if (n >= 3) for (const g of p.focos) expect(p.series[g], `${n} dias, ${g}`).toBeGreaterThanOrEqual(n >= 5 ? 10 : 5)
    }
  })
  it('com 6 dias, o core leve cai num dia de aula', () => {
    const p = montarPlano(agora, { alvo: mais('braco') }, DIAS, 600)
    expect(p.semana[3]).toBe('meta-core')
  })
  it('a natação anda em idas e voltas de 25 m, e alivia na quarta semana', () => {
    const n = nadoEm4(730, false)
    expect(n.map(x => x.metros)).toEqual([750, 850, 900, 700])
    for (const x of n) expect(x.tiros * 50 + 200).toBe(x.metros)
    expect(metrosDeAgora(estado())).toBe(600)
  })
  it('entra na semana sem perder as fichas nem a semana de antes', () => {
    const S = estado({ routines: [{ id: 'minha', name: 'Minha', ex: [] }], week: { 2: ['minha'] } })
    expect(diasIniciais(S).musculacao).toEqual([2])
    const p = montarPlano(agora, { alvo: mais('braco') }, DIAS, 600)
    usarPlano(S, p, '2026-12-28')
    usarPlano(S, montarPlano(agora, { alvo: mais('peito') }, { ...DIAS, musculacao: [1, 3, 5] }, 600), '2026-12-29')
    expect(S.routines.filter(r => r.id.startsWith('meta-'))).toHaveLength(3)
    expect(S.routines[0]!.id).toBe('minha')
    voltarSemana(S)
    expect(S.week).toEqual({ 2: ['minha'] })
    expect(planoSalvo(S)).toBeNull()
  })
  it('diz as aulas do dia, conforme a semana do plano', () => {
    const S = estado({ horarios: { pilates: { hora: '07:00', min: 60, dias: { 1: '18:30', 2: '' } } } })
    usarPlano(S, montarPlano(agora, { alvo: mais('braco') }, { ...DIAS, natacao: [1] }, 600), '2026-12-28')
    const s = planoSalvo(S)!
    expect(aulasDo(S, 1, '2026-12-28').map(a => a.nome)).toEqual(['Pilates', 'Natação'])
    expect(aulasDo(S, 3, '2027-01-06').map(a => a.nome)).toEqual(['Pilates'])
    expect(aulasDo(S, 1, '2027-01-04')[1]!.texto).toContain('650 m')
    expect(semanaDoPlano(s, '2027-01-25')).toEqual({ n: 4, acabou: true })
    // A hora que o Aly já tinha marcado num dia continua, e desfazer devolve os dias de antes.
    expect(aulasDo(S, 1, '2026-12-28')[0]!.texto).toMatch(/^18:30 · Foco/)
    expect(aulasDo(S, 2)).toEqual([])
    voltarSemana(S)
    expect([0, 1, 2, 3, 4, 5, 6].filter(d => aulasDo(S, d).length)).toEqual([1, 2])
    expect(aulasDo(S, 1)).toEqual([{ tipo: 'pilates', nome: 'Pilates', texto: '18:30' }])
  })
})

describe('ajustar cada medida à mão', () => {
  it('mostra o corpo novo sem mexer no que está salvo, e troca só o que foi mexido', () => {
    const S = medido({ peso: 80, upperArmRight: 35, upperArmLeft: 34, waist: 90 }), antes = structuredClone(S)
    const c = corpoDe(comMedidas(S, { upperArmRight: 36, peso: 81 }, '2026-12-29'))
    expect(S).toEqual(antes)
    expect([valorDe(c, 'upperArmRight'), valorDe(c, 'upperArmLeft'), valorDe(c, 'braco'), valorDe(c, 'waist'), valorDe(c, 'peso')]).toEqual([36, 34, 35, 90, 81])
  })
  it('num dia novo, a leitura anterior continua no histórico e os outros campos não são inventados', () => {
    const s = comMedidas(medido({ waist: 90, chest: 100 }), { waist: 88 }, '2026-12-31')
    expect(pontosDe(s, 'waist').map(p => [p.d, p.y])).toEqual([['2026-12-29', 90], ['2026-12-31', 88]])
    expect(pontosDe(s, 'chest')).toHaveLength(1)
    expect(pontosDe(s, 'hips')).toHaveLength(0)
  })
  it('todo campo tem um valor para partir, menos o peso sem registro', () => {
    const c = corpoDe(estado())
    for (const { key } of CAMPOS) if (key === 'peso') expect(valorDe(c, key)).toBeNull(); else { expect(valorDe(c, key), key).toBeGreaterThan(0); expect(foraDaFaixa(key, valorDe(c, key)!), key).toBe(false) }
  })
  it('estranha um valor com um zero a mais', () => { expect(foraDaFaixa('upperArmLeft', 350)).toBe(true); expect(foraDaFaixa('bodyFat', 0)).toBe(true) })
})
