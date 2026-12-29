// As animações do catálogo têm poucas imagens (umas 12 em 3 segundos): a figura fica parada um
// segundo e faz o movimento inteiro em meio segundo. Aqui o arquivo é lido como está, sem ser
// alterado, e se calcula um ritmo melhor para mostrá-lo: menos tempo parado, movimento mais lento
// e uma passagem gradual de uma imagem para a outra. Quem desenha é ClipeFluido.jsx.

export type Amostra = { inicio: number; fim: number; chave: boolean; pts: number }
export type Video = { codec: string; descricao: Uint8Array; largura: number; altura: number; amostras: Amostra[]; duracoes: number[] }

/** Lê o índice de um MP4 H.264 de uma faixa só. Devolve null se o arquivo fugir disso. */
export function lerMp4(buf: ArrayBuffer): Video | null {
  try { return ler(buf) } catch { return null }
}

function ler(buf: ArrayBuffer): Video | null {
  const v = new DataView(buf)
  const caixas = (de: number, ate: number) => {
    const m = new Map<string, [number, number]>()
    for (let o = de; o + 8 <= ate;) {
      const n = v.getUint32(o)
      if (n < 8) break
      m.set(String.fromCharCode(v.getUint8(o + 4), v.getUint8(o + 5), v.getUint8(o + 6), v.getUint8(o + 7)), [o + 8, o + n])
      o += n
    }
    return m
  }
  let area: [number, number] = [0, buf.byteLength]
  let escala = 0
  for (const nome of ['moov', 'trak', 'mdia', 'minf', 'stbl']) {
    const dentro = caixas(...area)
    const mdhd = dentro.get('mdhd')
    if (mdhd) escala = v.getUint32(mdhd[0] + (v.getUint8(mdhd[0]) ? 20 : 12))
    const c = dentro.get(nome)
    if (!c) return null
    area = c
  }
  const t = caixas(...area)
  const stsd = t.get('stsd'), stsz = t.get('stsz'), stsc = t.get('stsc'), stco = t.get('stco'), stts = t.get('stts')
  if (!stsd || !stsz || !stsc || !stco || !stts || !escala) return null

  const entrada = stsd[0] + 8
  const avcC = caixas(entrada + 86, entrada + v.getUint32(entrada)).get('avcC')
  if (!avcC) return null
  const descricao = new Uint8Array(buf.slice(...avcC))
  const codec = 'avc1.' + [...descricao.subarray(1, 4)].map(x => x.toString(16).padStart(2, '0')).join('')

  // Cada tabela "n vezes o mesmo valor" vira uma lista com um valor por amostra.
  const abrir = (c: [number, number] | undefined) => {
    const l: number[] = []
    if (c) for (let i = 0, n = v.getUint32(c[0] + 4); i < n; i++) {
      const vezes = v.getUint32(c[0] + 8 + i * 8), valor = v.getInt32(c[0] + 12 + i * 8)
      for (let k = 0; k < vezes; k++) l.push(valor)
    }
    return l
  }
  const deltas = abrir(stts), desvios = abrir(t.get('ctts'))
  const fixo = v.getUint32(stsz[0] + 4), total = v.getUint32(stsz[0] + 8)
  const stss = t.get('stss')
  const chaves = stss && new Set(Array.from({ length: v.getUint32(stss[0] + 4) }, (_, i) => v.getUint32(stss[0] + 8 + i * 4) - 1))

  const amostras: Amostra[] = []
  const faixas = v.getUint32(stsc[0] + 4), blocos = v.getUint32(stco[0] + 4)
  let dts = 0, fimDoVideo = 0
  for (let b = 0, f = 0; b < blocos; b++) {
    while (f + 1 < faixas && v.getUint32(stsc[0] + 8 + (f + 1) * 12) <= b + 1) f++
    let pos = v.getUint32(stco[0] + 8 + b * 4)
    for (let k = v.getUint32(stsc[0] + 12 + f * 12); k > 0 && amostras.length < total; k--) {
      const i = amostras.length
      const tam = fixo || v.getUint32(stsz[0] + 12 + i * 4)
      const pts = dts + (desvios[i] || 0)
      if (pos + tam > buf.byteLength) return null
      amostras.push({ inicio: pos, fim: pos + tam, chave: !chaves || chaves.has(i), pts: pts / escala })
      pos += tam
      const delta = deltas[i] ?? 0
      dts += delta
      fimDoVideo = Math.max(fimDoVideo, (pts + delta) / escala)
    }
  }
  if (!amostras.length || amostras.length !== total) return null
  const pts = amostras.map(a => a.pts).sort((a, b) => a - b)
  return {
    codec, descricao, amostras,
    largura: v.getUint16(entrada + 32), altura: v.getUint16(entrada + 34),
    duracoes: pts.map((p, i) => (pts[i + 1] ?? fimDoVideo) - p),
  }
}

export type Ritmo = { total: number; passos: { em: number; parado: number; passagem: number }[] }

const PAUSA = 0.4       // a partir daqui a imagem conta como pausa, e é a pausa que sobra
const ESTICAR = 2.4     // o movimento fica no máximo tantas vezes mais lento

/** O novo ritmo, a partir de quanto cada imagem durava. A volta inteira nunca passa da original. */
export function ritmo(duracoes: number[]): Ritmo {
  const n = duracoes.length
  const pausa = duracoes.map(d => d >= PAUSA)
  const movs = duracoes.filter((_, i) => !pausa[i]).sort((a, b) => a - b)
  const base = movs[movs.length >> 1] || 0.1
  // Quem sai de uma pausa, ou chega nela, vai mais devagar: o movimento arranca e freia.
  const peso = duracoes.map((d, i) => (pausa[i] ? base : d) * (pausa[i] || pausa[(i + 1) % n] ? 1.4 : 1))
  const movimento = peso.reduce((a, b) => a + b, 0)
  const sobra = duracoes.reduce((a, b) => a + b, 0) - PAUSA * pausa.filter(Boolean).length
  const fator = pausa.includes(true) ? Math.min(ESTICAR, Math.max(sobra, 0) / movimento) : 1
  let em = 0
  const passos = duracoes.map((_, i) => {
    const p = { em, parado: pausa[i] ? PAUSA : 0, passagem: (peso[i] ?? base) * fator }
    em += p.parado + p.passagem
    return p
  })
  return { total: em, passos }
}

/** No instante t (segundos): a imagem atual e quanto da próxima já aparece, de 0 a 1. */
export function noInstante(r: Ritmo, t: number): { i: number; mistura: number } {
  const x = ((t % r.total) + r.total) % r.total
  let i = r.passos.length - 1
  while (i > 0 && r.passos[i]!.em > x) i--
  const p = r.passos[i]!
  const mistura = p.passagem > 0 ? (x - p.em - p.parado) / p.passagem : 0
  return { i, mistura: Math.min(1, Math.max(0, mistura)) }
}
