// The network half of Plan › Routine from a photo (plan-photo.ts is the pure half): one request
// with the picture to the AI provider this phone's Coach is set up with, over the same guarded
// fetch and the same key in secure storage. Google Gemini's free tier reads photos, so a free key
// from aistudio.google.com is enough.
//
// The Coach's adapters only send text, and they are shared with the server, so the three request
// shapes that carry an image live here instead: Gemini's inline_data, Anthropic's image block and
// Chat Completions' image_url (OpenAI, OpenRouter, MiniMax, any compatible endpoint).
import { HTTP_PROVIDERS, baseUrlFor } from '../../../api/coach/core/providers.js'
import { endpointUrl } from '../../../api/coach/core/adapters/http.js'
import { ANTHROPIC_VERSION } from '../../../api/coach/core/adapters/anthropic.js'
import { guardedFetch } from './coach-local.js'
import { getApiKey } from './coach-secrets.js'
import { loadCoachDevice } from './coach-device.js'
import { PHOTO_PROMPT } from './plan-photo.ts'

export const KEY_URL = 'https://aistudio.google.com/apikey'
const TIMEOUT_MS = 120000

type Device = { mode?: string, provider?: string, model?: string, baseUrl?: string }
type ProviderMeta = { defaultModel?: string | null, keyOptional?: boolean }
const PROVIDERS = HTTP_PROVIDERS as unknown as Record<string, ProviderMeta>

export class PhotoAiError extends Error {
  code: string
  constructor(code: string, message = code) { super(message); this.code = code }
}

/** Which provider and model a photo would go to, or null when this phone has no Coach set up. */
export async function photoProvider(): Promise<{ provider: string, model: string, base: string } | null> {
  const d = (await loadCoachDevice()) as Device | null
  if (!d || d.mode !== 'byok' || !d.provider || !PROVIDERS[d.provider]) return null
  const cfg = { provider: d.provider, providerOptions: d.baseUrl ? { [d.provider]: { baseUrl: d.baseUrl } } : {} }
  const model = d.model || PROVIDERS[d.provider]?.defaultModel || ''
  const base = baseUrlFor(d.provider, cfg) as string
  return model && base ? { provider: d.provider, model, base } : null
}

/** A request for `provider`, as [path, headers, body], and how to read the text from its answer. */
function requestFor(provider: string, model: string, key: string, mime: string, data: string) {
  if (provider === 'gemini') return {
    path: `/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    headers: { 'x-goog-api-key': key },
    body: {
      contents: [{ role: 'user', parts: [{ text: PHOTO_PROMPT }, { inline_data: { mime_type: mime, data } }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0 }
    },
    text: (j: any) => (j?.candidates?.[0]?.content?.parts || []).map((p: any) => p?.text || '').join('')
  }
  if (provider === 'anthropic') return {
    path: '/v1/messages',
    headers: { 'x-api-key': key, 'anthropic-version': ANTHROPIC_VERSION, 'anthropic-dangerous-direct-browser-access': 'true' },
    body: {
      model, max_tokens: 8000,
      messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: mime, data } }, { type: 'text', text: PHOTO_PROMPT }] }]
    },
    text: (j: any) => (j?.content || []).map((p: any) => p?.text || '').join('')
  }
  return {
    path: '/v1/chat/completions',
    headers: key ? { authorization: 'Bearer ' + key } : {},
    body: {
      model,
      messages: [{ role: 'user', content: [{ type: 'text', text: PHOTO_PROMPT }, { type: 'image_url', image_url: { url: `data:${mime};base64,${data}` } }] }],
      ...(provider === 'compatible' ? {} : { response_format: { type: 'json_object' } })
    },
    text: (j: any) => {
      const c = j?.choices?.[0]?.message?.content
      return Array.isArray(c) ? c.map((p: any) => p?.text || '').join('') : String(c || '')
    }
  }
}

/** The model's answer (text) for a JPEG or PNG given as base64. Throws PhotoAiError: 'no-coach'
 *  when no provider is set up, 'no-key' when it needs a key this phone has not got, 'http' with
 *  the provider's own message when it refused. */
export async function readPlanPhoto(mime: string, data: string): Promise<string> {
  const p = await photoProvider()
  if (!p) throw new PhotoAiError('no-coach')
  const key = String((await getApiKey()) || '')
  if (!key && !PROVIDERS[p.provider]?.keyOptional) throw new PhotoAiError('no-key')
  const req = requestFor(p.provider, p.model, key, mime, data)
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS)
  try {
    const res = await guardedFetch(endpointUrl(p.base, req.path), {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', ...req.headers },
      body: JSON.stringify(req.body)
    }) as Response
    let j: any = null
    try { j = await res.json() } catch { /* not JSON */ }
    if (!res.ok) {
      const m = j?.error?.message || j?.error?.type || j?.message || ''
      throw new PhotoAiError('http', `${res.status}${m ? ': ' + String(m).slice(0, 200) : ''}`)
    }
    return req.text(j)
  } finally {
    clearTimeout(timer)
  }
}

/** A picked image file as a JPEG of at most `max` px on its long side, base64 without the
 *  data: prefix. Smaller is faster and stays well inside every provider's size limit. */
export async function shrinkPhoto(file: Blob, max = 1600): Promise<{ mime: string, data: string }> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new PhotoAiError('image'))
      i.src = url
    })
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(img.naturalWidth * scale))
    c.height = Math.max(1, Math.round(img.naturalHeight * scale))
    const g = c.getContext('2d')
    if (!g) throw new PhotoAiError('image')
    g.fillStyle = '#fff'
    g.fillRect(0, 0, c.width, c.height)
    g.drawImage(img, 0, 0, c.width, c.height)
    return { mime: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.85).split(',')[1] || '' }
  } finally {
    URL.revokeObjectURL(url)
  }
}
