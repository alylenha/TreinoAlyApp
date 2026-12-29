// O toque que se sente. O Safari do iPhone não tem navigator.vibrate; a única vibração que uma página
// consegue ali é a do interruptor nativo (<input type="checkbox" switch>), e desde o iOS 26.5 só quando o
// dedo toca nele de verdade. Por isso Tatil põe um interruptor invisível por cima do desenho do botão.
import { appleTouchDevice, vibrate, vibrateSupported } from '../lib/sound.js'

const ATRIBUTO = { switch: '' }

/** Um botão que vibra ao ser tocado. Com `marcado` definido ele é uma caixa de marcar. */
export function Tatil({ className = '', rotulo, marcado, pressionado, desligado, onToque, children, style }) {
  const caixa = marcado !== undefined
  return <span className={'pp-tatil ' + className} style={style} data-off={desligado ? '' : undefined}>
    <span className="pp-tatil-v" aria-hidden="true">{children}</span>
    <input type="checkbox" {...ATRIBUTO} aria-label={rotulo} disabled={desligado}
      {...(caixa ? { role: 'checkbox', checked: !!marcado } : { role: 'button', 'aria-pressed': pressionado })}
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.click() } }}
      onChange={() => { vibrate(12); onToque() }} />
  </span>
}

let escondido = null
/** Um tique fora de um toque, ao girar o anel. No iPhone só funciona até o iOS 26.4; depois disso não faz nada. */
export function tique() {
  if (vibrateSupported()) { vibrate(8); return }
  if (!appleTouchDevice()) return
  if (!escondido) {
    escondido = document.createElement('label')
    escondido.setAttribute('aria-hidden', 'true')
    escondido.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none'
    const i = document.createElement('input')
    i.type = 'checkbox'; i.tabIndex = -1; i.setAttribute('switch', '')
    escondido.append(i)
    document.body.append(escondido)
  }
  escondido.click()
}
