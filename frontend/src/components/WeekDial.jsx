import { t, tn } from '../lib/i18n.js'

const TICKS = 48

// O mostrador da semana na versão pessoal: um anel de tracinhos com quanto do plano já foi feito.
// Sem nada planejado não há fração a mostrar, e o cartão não aparece.
export default function WeekDial({ done, planned, streak }) {
  if (!planned) return null
  const part = Math.min(1, done / planned)
  const lit = Math.round(part * TICKS)
  return <div className="ps-dial">
    <div className="ps-dial-t">
      <div><div className="ps-dial-n hot">{done} / {planned}</div><div className="ps-dial-l">{t('this week')}</div></div>
      <div><div className="ps-dial-n">{streak}</div><div className="ps-dial-l">{tn('semana seguida', 'semanas seguidas', streak)}</div></div>
    </div>
    <svg viewBox="0 0 148 148" aria-hidden="true">
      {Array.from({ length: TICKS }, (_, i) => <line key={i} className={i < lit ? 'on' : undefined}
        x1="74" y1="4" x2="74" y2="18" transform={`rotate(${i * 360 / TICKS} 74 74)`} />)}
      <text x="74" y="85">{Math.round(part * 100)}%</text>
    </svg>
  </div>
}
