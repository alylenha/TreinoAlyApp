// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BACKUP_EVERY_DAYS, PERSONAL, PERSONAL_OFF, askPersistentStorage, backupDone, backupDue, greeting, handOver, personalDefaults, routineName, snoozeBackup } from './personal.ts'
import { lazyAssets } from '../../scripts/sw-stamp.mjs'
import { STARTER_PLANS } from '../../../api/coach/core/starter-plans.js'
import { MODULE_IDS, isOn } from './modules.js'

const S = { workouts: [{ d: '2026-12-01' }] }
beforeEach(() => localStorage.clear())

describe('versão pessoal', () => {
  it('fica desligada num build comum', () => expect(PERSONAL).toBe(false))
  it('nasce em português, com os módulos do documento desligados e os outros ligados', () => {
    const s = personalDefaults({ lang: 'en', langAuto: true })
    expect(s.lang).toBe('pt-BR')
    expect(s.langAuto).toBe(false)
    expect(MODULE_IDS.filter(id => !isOn(s, id)).sort()).toEqual([...PERSONAL_OFF].sort())
    for (const id of ['body', 'motivation', 'effort', 'plates', 'strength']) expect(isOn(s, id)).toBe(true)
  })
  it('traduz o nome de todo plano pronto', () => {
    for (const p of Object.values(STARTER_PLANS)) for (const [, name] of p.routines) {
      expect(routineName(name)).not.toMatch(/Day|Upper|Lower|Body|weight|Dumb|Bands|room/)
    }
    expect(routineName('Upper A')).toBe('Superior A')
  })
  it('não quebra onde o navegador não oferece armazenamento persistente', async () => {
    expect(await askPersistentStorage(undefined)).toBe(false)
    const persist = vi.fn(async () => true)
    expect(await askPersistentStorage({ persisted: async () => false, persist })).toBe(true)
    expect(persist).toHaveBeenCalledOnce()
  })
})

describe('sem internet', () => {
  it('guarda os textos em português junto com o app, e só na versão pessoal', () => {
    const chunk = id => ({ type: 'chunk', code: 'x', moduleIds: ['/app/src/locales/' + id + '.js'] })
    const bundle = { 'a/pt.js': chunk('pt'), 'a/pt-BR.js': chunk('pt-BR'), 'a/de.js': chunk('de') }
    expect(lazyAssets(bundle, { personal: true })).toEqual(['./a/pt-BR.js', './a/pt.js'])
    expect(lazyAssets(bundle, { personal: false })).toEqual([])
  })
})

describe('lembrete de backup', () => {
  it('não cobra um app vazio nem dados recentes', () => {
    expect(backupDue({}, '2026-12-28')).toBe(null)
    expect(backupDue(S, '2026-12-14')).toBe(null)
  })
  it('cobra depois do prazo, contando do primeiro registro de qualquer tipo', () => {
    expect(backupDue(S, '2026-12-15')).toBe(BACKUP_EVERY_DAYS)
    expect(backupDue({ activities: { a: { d: '2026-12-01' }, apagada: { _ts: 1 } } }, '2026-12-15')).toBe(14)
    expect(backupDue({ bodyweight: [{ d: '2026-12-01' }] }, '2026-12-15')).toBe(14)
  })
  it('um backup zera a conta e adiar cala por três dias', () => {
    snoozeBackup('2026-12-15')
    expect(backupDue(S, '2026-12-17')).toBe(null)
    expect(backupDue(S, '2026-12-18')).toBe(17)
    backupDone('2026-12-18')
    expect(backupDue(S, '2026-12-31')).toBe(null)
    expect(backupDue(S, '2027-01-01')).toBe(14)
  })
  it('desistir da folha de compartilhar não conta como backup', async () => {
    const share = vi.fn(async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }) })
    vi.stubGlobal('navigator', { canShare: () => true, share })
    expect(await handOver(new Blob(['{}']), 'b.json')).toBe(false)
    vi.unstubAllGlobals()
  })
})

describe('visual', () => {
  it('nasce claro, com o laranja', () => {
    const s = personalDefaults({ theme: 'dark', accent: 'brand' })
    expect([s.theme, s.accent, s.accentCustom]).toEqual(['light', 'custom', '#ff6b00'])
  })
  it('cumprimenta pela hora', () => {
    expect([0, 4, 5, 11, 12, 17, 18, 23].map(greeting)).toEqual(['Boa noite', 'Boa noite', 'Bom dia', 'Bom dia', 'Boa tarde', 'Boa tarde', 'Boa noite', 'Boa noite'])
  })
})
