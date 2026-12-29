import { useEffect, useRef, useState } from 'react'
import { lerMp4, noInstante, ritmo } from './clipe.ts'

// Mostra a animação de um exercício com passagem gradual entre as imagens (o porquê está em
// clipe.ts). Só a exibição muda: os arquivos do catálogo têm licença própria e ficam intactos.

const GUARDAR = 8
const prontos = new Map()   // endereço -> promessa das imagens, a mais antiga primeiro

async function abrir(src) {
  const r = await fetch(src)
  if (!r.ok) throw new Error('HTTP ' + r.status)
  const buf = await r.arrayBuffer()
  const video = lerMp4(buf)
  if (!video || video.amostras.length < 2) throw new Error('formato')
  const config = { codec: video.codec, description: video.descricao, codedWidth: video.largura, codedHeight: video.altura }
  if (!(await VideoDecoder.isConfigSupported(config)).supported) throw new Error('codec')
  const imagens = []
  const decoder = new VideoDecoder({
    output: frame => {
      const c = document.createElement('canvas')
      c.width = video.largura; c.height = video.altura
      c.getContext('2d').drawImage(frame, 0, 0, c.width, c.height)
      imagens.push(c)
      frame.close()
    },
    error: () => {},   // flush() abaixo rejeita com o mesmo erro
  })
  try {
    decoder.configure(config)
    for (const a of video.amostras) {
      decoder.decode(new EncodedVideoChunk({
        type: a.chave ? 'key' : 'delta', timestamp: Math.round(a.pts * 1e6), data: new Uint8Array(buf, a.inicio, a.fim - a.inicio),
      }))
    }
    await decoder.flush()
  } finally {
    if (decoder.state !== 'closed') decoder.close()
  }
  if (imagens.length !== video.amostras.length) throw new Error('imagens')
  return { imagens, ritmo: ritmo(video.duracoes), largura: video.largura, altura: video.altura }
}

function carregar(src) {
  let p = prontos.get(src)
  if (p) prontos.delete(src)
  else {
    // Um decodificador que trava não pode segurar a tela: depois de 4 s, o vídeo comum assume.
    p = Promise.race([abrir(src), new Promise((_, no) => setTimeout(() => no(new Error('demorou')), 4000))])
    p.catch(() => { if (prontos.get(src) === p) prontos.delete(src) })
  }
  prontos.set(src, p)
  while (prontos.size > GUARDAR) prontos.delete(prontos.keys().next().value)
  return p
}

/** undefined: carregando. null: não dá neste aparelho ou arquivo, use o vídeo. */
export function useClipeFluido(src, ligado) {
  const pode = Boolean(ligado && src && typeof VideoDecoder !== 'undefined')
  const [lido, setLido] = useState({ src: null, clipe: undefined })
  useEffect(() => {
    if (!pode) return
    let vivo = true
    carregar(src).then(clipe => { if (vivo) setLido({ src, clipe }) }, () => { if (vivo) setLido({ src, clipe: null }) })
    return () => { vivo = false }
  }, [src, pode])
  if (!pode) return null
  return lido.src === src ? lido.clipe : undefined
}

export default function ClipeFluido({ clipe, tocando, nome }) {
  const ref = useRef(null)
  const tempo = useRef(0)
  useEffect(() => { tempo.current = 0 }, [clipe])
  useEffect(() => {
    const el = ref.current
    const ctx = el.getContext('2d')
    let pedido = 0, antes = 0, visivel = true, ultimo = ''
    const desenhar = () => {
      const { i, mistura } = noInstante(clipe.ritmo, tempo.current)
      const chave = i + ':' + mistura
      if (chave === ultimo) return
      ultimo = chave
      ctx.globalAlpha = 1
      ctx.drawImage(clipe.imagens[i], 0, 0)
      if (mistura > 0) { ctx.globalAlpha = mistura; ctx.drawImage(clipe.imagens[(i + 1) % clipe.imagens.length], 0, 0) }
    }
    const quadro = agora => {
      // Depois de uma travada (ou de voltar para o app) continua de onde estava, sem pular.
      tempo.current += Math.min(agora - (antes || agora), 100) / 1000
      antes = agora
      desenhar()
      pedido = requestAnimationFrame(quadro)
    }
    const ligar = () => { if (tocando && visivel && !pedido) { antes = 0; pedido = requestAnimationFrame(quadro) } }
    const parar = () => { cancelAnimationFrame(pedido); pedido = 0 }
    desenhar()
    ligar()
    const io = typeof IntersectionObserver === 'undefined' ? null
      : new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel) ligar(); else parar() })
    io?.observe(el)
    return () => { parar(); io?.disconnect() }
  }, [clipe, tocando])
  return <canvas ref={ref} className="catvid" width={clipe.largura} height={clipe.altura} role="img" aria-label={nome} />
}
