import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { lerMp4, noInstante, ritmo } from './clipe.ts'

const PASTA = new URL('../../../catalogue/media/clip/', import.meta.url)
// O caso mais comum do catálogo: 1 s parado, 5 imagens rápidas, 1 s parado, 5 imagens rápidas.
const COMUM = [1, .1, .1, .1, .1, .1, 1, .1, .1, .1, .1, .1]

describe('ritmo', () => {
  it('troca tempo parado por movimento sem alongar a volta', () => {
    const r = ritmo(COMUM)
    expect(r.total).toBeLessThanOrEqual(3 + 1e-9)
    expect(r.passos[0].parado).toBe(0.4)
    for (const p of r.passos) expect(p.passagem).toBeGreaterThan(0.12)
  })
  it('sem pausas, mantém o tempo original', () => {
    expect(ritmo([.1, .1, .1]).total).toBeCloseTo(0.3)
  })
})

describe('noInstante', () => {
  it('a mistura anda sem saltos, inclusive na emenda do fim com o começo', () => {
    const r = ritmo(COMUM), pos = t => { const { i, mistura } = noInstante(r, t); return i + mistura }
    for (let t = 0; t < r.total; t += 1 / 60) {
      const d = pos(t + 1 / 60) - pos(t)
      expect(Math.min(Math.abs(d), Math.abs(d + COMUM.length))).toBeLessThan(0.15)
    }
  })
  it('fica parada na pausa', () => {
    expect(noInstante(ritmo(COMUM), 0.3)).toEqual({ i: 0, mistura: 0 })
  })
})

describe('lerMp4', () => {
  it('lê os clipes do catálogo', () => {
    const nomes = readdirSync(PASTA).filter((_, i) => i % 200 === 0)
    for (const nome of nomes) {
      const b = readFileSync(new URL(nome, PASTA))
      const v = lerMp4(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
      expect(v, nome).not.toBeNull()
      expect(v.amostras[0].chave).toBe(true)
      expect(v.largura).toBeLessThanOrEqual(180)
      expect(v.duracoes.every(d => d > 0), nome).toBe(true)
    }
  })
  it('recusa o que não é MP4', () => {
    expect(lerMp4(new Uint8Array(64).buffer)).toBeNull()
  })
})
