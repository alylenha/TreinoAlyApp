// O boneco que muda de forma: lê os contornos de lib/body-paths.js e move cada ponto conforme as medidas.
// Só geometria, sem React e sem dados do Aly; os números vêm de corpo.ts.

/** Um comando do contorno com coordenadas absolutas. `raio` só existe nos arcos. */
export interface Passo { c: string; p: [number, number][]; raio?: string }
type Mapa = (x: number, y: number) => [number, number]

/** Lê um contorno SVG (M L H V C Q A Z, maiúsculas ou minúsculas) em coordenadas absolutas. */
export function lerContorno(d: string): Passo[] {
  const out: Passo[] = []
  let x = 0, y = 0, x0 = 0, y0 = 0, i = 0
  const pula = () => { while (i < d.length && /[\s,]/.test(d[i]!)) i++ }
  const numero = () => {
    pula()
    const m = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i.exec(d.slice(i, i + 32))
    if (!m) throw new Error('contorno inválido em ' + i)
    i += m[0].length
    return Number(m[0])
  }
  const bandeira = () => { pula(); return d[i++]! }   // no arco, 0 e 1 podem vir colados
  let cmd = ''
  for (pula(); i < d.length; pula()) {
    if (/[a-z]/i.test(d[i]!)) cmd = d[i++]!
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase()
    const ponto = (): [number, number] => { const a = numero(), b = numero(); return rel ? [x + a, y + b] : [a, b] }
    if (C === 'Z') { out.push({ c: 'Z', p: [] }); x = x0; y = y0; continue }
    let passo: Passo
    if (C === 'H') passo = { c: 'L', p: [[numero() + (rel ? x : 0), y]] }
    else if (C === 'V') passo = { c: 'L', p: [[x, numero() + (rel ? y : 0)]] }
    else if (C === 'C') passo = { c: 'C', p: [ponto(), ponto(), ponto()] }
    else if (C === 'Q') passo = { c: 'Q', p: [ponto(), ponto()] }
    else if (C === 'A') { const raio = `${numero()} ${numero()} ${numero()} ${bandeira()} ${bandeira()}`; passo = { c: 'A', raio, p: [ponto()] } }
    else if (C === 'M' || C === 'L') passo = { c: C, p: [ponto()] }
    else throw new Error('comando ' + cmd)
    ;[x, y] = passo.p[passo.p.length - 1]!
    if (C === 'M') { x0 = x; y0 = y; cmd = rel ? 'l' : 'L' }
    out.push(passo)
  }
  return out
}

const n1 = (v: number) => Math.round(v * 10) / 10
export const escrever = (passos: Passo[], f: Mapa): string =>
  passos.map(s => s.c + (s.raio ? s.raio + ' ' : '') + s.p.map(([x, y]) => f(x, y).map(n1).join(' ')).join(' ')).join('')
