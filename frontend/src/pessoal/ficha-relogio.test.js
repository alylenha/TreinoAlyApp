// @vitest-environment happy-dom
// A ficha que vai dentro do app do relógio (docs/RELOGIO.md), montada pelas mesmas contas que
// começam um treino no iPhone. Mudou a ficha? Troque android/wear/src/treinoaly/treino-aly.json e rode:
//   ATUALIZAR_RELOGIO=1 npx vitest run src/pessoal/ficha-relogio.test.js
import { beforeAll, describe, expect, it } from 'vitest'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mergePlan, parsePlan } from '../lib/plan-share.js'
import { buildReady } from '../lib/watch-sync.ts'
import { setLang } from '../lib/i18n.js'

const pasta = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'android', 'wear', 'src', 'treinoaly')
const plano = readFileSync(join(pasta, 'treino-aly.json'), 'utf8')

function montar() {
  const S = { unit: 'kg', restSec: 90, weekStart: 1, routines: [], week: {}, workouts: [], customEx: [], dayPlan: {} }
  mergePlan(S, parsePlan(plano, 'kg'), { schedule: true })
  const treinos = [], semana = {}
  // 4 a 10 de janeiro de 2026: de domingo a sábado
  for (let d = 0; d < 7; d++) {
    const { today } = buildReady(S, `2026-01-${String(4 + d).padStart(2, '0')}`)
    if (!today) continue
    let i = treinos.findIndex(t => t.name === today.name)
    if (i < 0) i = treinos.push(today) - 1
    semana[d] = i
  }
  // O id da rotina muda a cada importação; no relógio vale o do arquivo.
  const doArquivo = Object.fromEntries(JSON.parse(plano).routines.map(r => [r.name, r.id]))
  for (const t of treinos) t.routineIds = [doArquivo[t.name]]
  return JSON.parse(JSON.stringify({
    restSec: 90, treinos, semana,
    settings: { lang: 'pt-BR', weighIn: false, health: false, restHaptics: true, crown: 'weight', accent: '#ff6b00', onAccent: '#000000', show: { zones: false } },
  }))
}

describe('a ficha do relógio', () => {
  beforeAll(() => setLang('pt-BR', false))
  it('é a do plano, com um treino para cada dia', () => {
    const ficha = montar()
    const arquivo = join(pasta, 'assets', 'ficha.json')
    if (process.env.ATUALIZAR_RELOGIO) writeFileSync(arquivo, JSON.stringify(ficha, null, 1) + '\n')
    expect(JSON.parse(readFileSync(arquivo, 'utf8'))).toEqual(ficha)
    const p = JSON.parse(plano)
    for (let d = 0; d < 7; d++) {
      const t = ficha.treinos[ficha.semana[d]], r = p.routines.find(x => x.id === p.week[d][0])
      expect(t.name).toBe(r.name)
      expect(t.entries.map(e => [e.id, e.sets.filter(s => !s.warmup).length])).toEqual(r.ex.map(e => [e.id, e.sets * (e.side && e.mode === 'time' ? 2 : 1)]))
    }
  })
})
