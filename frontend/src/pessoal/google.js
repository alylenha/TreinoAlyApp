// A conta Google e a agenda, direto do navegador, sem servidor. O acesso vale cerca de 1 hora e fica só na aba aberta.
// O app só enxerga a agenda que ele mesmo cria ("Treinos"): é o que o escopo calendar.app.created permite.
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { assinatura, corpoDo, eventosDa, passos } from './agenda.ts'

// O número público do app no Google (Google Cloud > Clientes). Não é segredo. Vazio, a agenda não aparece na tela.
export const CLIENTE = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''
const AGENDA = 'https://www.googleapis.com/auth/calendar.app.created'
const API = 'https://www.googleapis.com/calendar/v3'
const IDA = 'treino_google_ida', ACESSO = 'treino_google_acesso'

const toast = m => useUI.getState().toast(m)
const ler = (onde, k) => { try { return JSON.parse(onde.getItem(k)) } catch { return null } }
const acesso = () => { const a = ler(sessionStorage, ACESSO); return a && a.ate > Date.now() + 60000 ? a.token : null }
export const temAcesso = () => !!acesso()
export const ligacao = S => S.agendaGoogle || {}
const guardar = novo => useStore.getState().update(s => { s.agendaGoogle = { ...s.agendaGoogle, ...novo } })

/* ---------- entrar ---------- */

/** Vai à página do Google e volta. Quem já autorizou volta na hora, sem ver nada. */
function irAoGoogle(silencioso) {
  const estado = crypto.randomUUID()
  localStorage.setItem(IDA, JSON.stringify({ estado, silencioso, em: Date.now() }))
  const { email } = ligacao(useStore.getState().S)
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    client_id: CLIENTE, redirect_uri: location.origin + '/', response_type: 'token', scope: AGENDA + ' email', state: estado,
    ...(email ? { login_hint: email } : {}), ...(silencioso ? { prompt: 'none' } : email ? {} : { prompt: 'select_account' }),
  }))
}

let volta = null
/** Lê a resposta do Google no endereço, antes de as telas abrirem, e a tira de lá. */
export function receberVolta() {
  const p = new URLSearchParams(location.hash.slice(1))
  if (!p.has('state') || !(p.has('access_token') || p.has('error'))) return
  history.replaceState(null, '', location.pathname + '#/plan')
  const ida = ler(localStorage, IDA)
  localStorage.removeItem(IDA)
  if (!ida || ida.estado !== p.get('state') || Date.now() - ida.em > 15 * 60000) return
  if (p.has('error')) { volta = { erro: p.get('error'), silencioso: ida.silencioso }; return }
  if (!(p.get('scope') || '').split(' ').includes(AGENDA)) { volta = { erro: 'sem_agenda' }; return }
  sessionStorage.setItem(ACESSO, JSON.stringify({ token: p.get('access_token'), ate: Date.now() + Number(p.get('expires_in') || 3600) * 1000 }))
  volta = { ok: true }
}

/** Depois que os dados do aparelho abriram: termina o que a ida ao Google começou. */
export async function terminarVolta(nomeEx) {
  const v = volta
  volta = null
  if (!v) return
  if (v.ok) return atualizarAgenda(nomeEx)
  if (v.silencioso) return irAoGoogle(false)
  toast(v.erro === 'sem_agenda' ? 'Faltou marcar a permissão da agenda na tela do Google' : 'O Google não liberou o acesso à agenda')
}

/* ---------- a agenda ---------- */

async function pedir(caminho, method = 'GET', corpo) {
  const r = await fetch(caminho.startsWith('https:') ? caminho : API + caminho, {
    method, headers: { Authorization: 'Bearer ' + acesso(), ...(corpo ? { 'Content-Type': 'application/json' } : {}) }, body: corpo && JSON.stringify(corpo),
  })
  if (r.ok) return r.status === 204 ? null : r.json()
  if (method === 'DELETE' && (r.status === 404 || r.status === 410)) return null
  const erro = await r.json().catch(() => null)
  throw Object.assign(new Error(erro?.error?.message || String(r.status)), { status: r.status, motivo: erro?.error?.errors?.[0]?.reason })
}

const fuso = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo'

async function agendaTreinos() {
  const { email } = await pedir('https://www.googleapis.com/oauth2/v3/userinfo')
  const antes = ligacao(useStore.getState().S)
  if (antes.cal && antes.email === email) {
    try { await pedir('/calendars/' + encodeURIComponent(antes.cal)); return antes.cal } catch (e) { if (e.status !== 404 && e.status !== 410) throw e }
  }
  const { id } = await pedir('/calendars', 'POST', { summary: 'Treinos', timeZone: fuso() })
  guardar({ cal: id, email, feito: null })
  return id
}

async function lerSeries(base) {
  const out = []
  let pagina = ''
  do {
    const r = await pedir(`${base}?maxResults=2500&privateExtendedProperty=treino%3D1${pagina && '&pageToken=' + encodeURIComponent(pagina)}`)
    out.push(...(r.items || []))
    pagina = r.nextPageToken || ''
  } while (pagina)
  return out
}

let emCurso = false
/** Deixa a agenda igual ao app. Sem acesso valendo, passa antes pelo Google. `tirar` limpa os próximos treinos. */
export async function atualizarAgenda(nomeEx, { tirar = false, quieto = false } = {}) {
  if (emCurso) return
  if (!acesso()) { if (!quieto) irAoGoogle(!!ligacao(useStore.getState().S).email); return }
  emCurso = true
  try {
    const cal = await agendaTreinos()
    const base = `/calendars/${encodeURIComponent(cal)}/events`
    const evs = tirar ? [] : eventosDa(useStore.getState().S, nomeEx)
    const agora = new Date()
    for (const p of passos(evs, await lerSeries(base), agora)) {
      if (p.faz === 'criar') await pedir(base, 'POST', corpoDo(p.ev, agora, fuso()))
      else if (p.faz === 'apagar') await pedir(`${base}/${encodeURIComponent(p.id)}`, 'DELETE')
      else await pedir(`${base}/${encodeURIComponent(p.id)}`, 'PATCH', p.corpo)
    }
    guardar({ ligado: !tirar, feito: assinatura(evs) })
    toast(tirar ? 'Próximos treinos tirados da agenda' : 'Agenda atualizada')
  } catch (e) {
    if (e.status === 401) sessionStorage.removeItem(ACESSO)
    toast(e.status === 401 ? 'O acesso ao Google venceu. Toque em Atualizar agenda'
      : e.motivo === 'accessNotConfigured' ? 'Falta ativar a API do Google Agenda no Google Cloud'
        : e.status ? `O Google recusou (${e.status}). Tente de novo` : 'Sem internet. A agenda não foi atualizada')
  } finally { emCurso = false }
}
