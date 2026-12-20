/**
 * prompt-link — Hermes Desktop plugin
 *
 * 链接形状（只在装了桌面端的机器上生效）：
 *   hermes://open/prompt-link?text=<URL 编码的提示词>&k=<密钥>
 *   hermes://prompt-link/go?text=<URL 编码的提示词>&k=<密钥>
 *
 * 行为：
 *   1. 桌面端收到链接后跳到本插件的页面路由；
 *   2. 插件新建一个空白对话，把 text 写进主输入框并聚焦；
 *   3. 只填不发，等用户检查后自己按回车。
 *
 * 安全：
 *   - 必须带对 k 参数才会生效，防止任意网页伪造链接往输入框塞指令；
 *   - 不调用 submit，永不自动发送；
 *   - text 去掉控制字符，最长 4000 字。
 *
 * 密钥：不需要改代码。首次加载时自动生成一个随机密钥，存在本机插件存储里。
 * 在插件页（hermes://open/prompt-link，或命令面板「Prompt link：密钥与说明」）
 * 可以查看、复制、修改或重新生成；把密钥写进生成链接的脚本即可。
 *
 * 安装位置（桌面端本机）：
 *   <Hermes 数据目录>/desktop-plugins/prompt-link/plugin.js
 */

import { Button, Input, PALETTE_AREA, ROUTES_AREA, host } from '@hermes/plugin-sdk'
import { useEffect, useState } from 'react'
import { jsx, jsxs } from 'react/jsx-runtime'

const ID = 'prompt-link'
const ROUTE_OPEN = '/prompt-link'
const ROUTE_PLUGIN = '/prompt-link/go'
const STORAGE_KEY = 'key'
const MAX_TEXT = 4000

function randomKey() {
  const bytes = new Uint8Array(9)
  crypto.getRandomValues(bytes)
  let raw = ''
  for (const b of bytes) {
    raw += String.fromCharCode(b)
  }
  return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function ensureKey(ctx) {
  let key = String(ctx.storage.get(STORAGE_KEY, '') || '').trim()
  if (!key) {
    key = randomKey()
    ctx.storage.set(STORAGE_KEY, key)
  }
  return key
}

function normalize(raw) {
  return String(raw ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u2028\u2029]/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .slice(0, MAX_TEXT)
}

function parseHash(hash) {
  const raw = String(hash || '').replace(/^#/, '')
  const q = raw.indexOf('?')
  if (q < 0) {
    return { path: raw, params: new URLSearchParams() }
  }
  return { path: raw.slice(0, q), params: new URLSearchParams(raw.slice(q + 1)) }
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

async function fillNewChat(text) {
  await host.newChat()
  let ok = false
  for (let i = 0; i < 30 && !ok; i++) {
    ok = await host.composer.setDraft('new', text)
    if (!ok) {
      ok = await host.composer.setDraft(null, text)
    }
    if (!ok) {
      await sleep(150)
    }
  }
  if (!ok) {
    return false
  }
  try {
    host.composer.focus(null)
  } catch {
    /* focus 不影响结果 */
  }
  return true
}

async function handleLink(ctx, hash) {
  const { path, params } = parseHash(hash)
  if (path !== ROUTE_OPEN && path !== ROUTE_PLUGIN) {
    return
  }
  const hasText = params.has('text') || params.has('prompt')
  if (!hasText) {
    // 链接没带提示词：当作打开设置页
    return
  }
  const key = params.get('k') || ''
  const expected = ensureKey(ctx)
  if (key !== expected) {
    host.notify({ kind: 'error', message: 'prompt-link：链接密钥不对，已忽略。到插件页查看当前密钥。' })
    return
  }
  const text = normalize(params.get('text') ?? params.get('prompt') ?? '')
  if (!text.trim()) {
    host.notify({ kind: 'error', message: 'prompt-link：链接里没有提示词。' })
    return
  }
  try {
    const ok = await fillNewChat(text)
    if (ok) {
      host.notify({ kind: 'success', message: '提示词已填好，检查后按回车发送。' })
    } else {
      host.notify({ kind: 'error', message: 'prompt-link：没找到输入框，提示词未填入。' })
    }
  } catch (e) {
    host.notify({ kind: 'error', message: 'prompt-link 失败：' + (e && e.message ? e.message : String(e)) })
  }
}

function startWatcher(ctx) {
  let busy = false
  let last = ''
  const tick = () => {
    if (busy) {
      return
    }
    const hash = window.location.hash || ''
    const { path } = parseHash(hash)
    if (path !== ROUTE_OPEN && path !== ROUTE_PLUGIN) {
      // 离开路由后已处理记录要清掉，同一个链接再次进来才会重新处理
      last = ''
      return
    }
    if (hash === last) {
      return
    }
    last = hash
    busy = true
    handleLink(ctx, hash)
      .catch(() => {})
      .finally(() => {
        busy = false
      })
  }
  tick()
  const timer = setInterval(tick, 400)
  window.addEventListener('hashchange', tick)
  window.addEventListener('popstate', tick)
  const stop = () => {
    clearInterval(timer)
    window.removeEventListener('hashchange', tick)
    window.removeEventListener('popstate', tick)
  }
  if (typeof ctx.onDispose === 'function') {
    ctx.onDispose(stop)
  }
}

function Page({ ctx }) {
  const [saved, setSaved] = useState(() => ensureKey(ctx))
  const [draft, setDraft] = useState(saved)
  const [copied, setCopied] = useState('')

  useEffect(() => {}, [])

  const save = () => {
    const value = draft.trim()
    if (!value) {
      host.notify({ kind: 'error', message: '密钥不能为空。' })
      return
    }
    if (/\s/.test(value)) {
      host.notify({ kind: 'error', message: '密钥不能带空格。' })
      return
    }
    ctx.storage.set(STORAGE_KEY, value)
    setSaved(value)
    setDraft(value)
    host.notify({ kind: 'success', message: '密钥已保存；旧链接里的旧密钥会失效。' })
  }

  const regen = () => {
    const value = randomKey()
    ctx.storage.set(STORAGE_KEY, value)
    setSaved(value)
    setDraft(value)
    host.notify({ kind: 'success', message: '已生成新密钥；旧链接里的旧密钥会失效。' })
  }

  const copy = () => {
    let p = null
    try {
      p = ctx.os && ctx.os.writeClipboard ? ctx.os.writeClipboard(saved) : null
    } catch {
      p = null
    }
    if (!p) {
      host.notify({ kind: 'info', message: '请手动选中密钥复制。' })
      return
    }
    Promise.resolve(p).then(ok => {
      if (ok) {
        setCopied(saved)
        host.notify({ kind: 'success', message: '密钥已复制。' })
      } else {
        host.notify({ kind: 'info', message: '复制失败，请手动选中复制。' })
      }
    })
  }

  const sample = `hermes://open/prompt-link?text=<URL编码的提示词>&k=${saved}`

  return jsxs('div', {
    style: {
      padding: '28px 32px',
      display: 'grid',
      gap: 16,
      alignContent: 'start',
      height: '100%',
      overflow: 'auto',
      color: 'var(--ui-text-secondary)',
      fontSize: 14
    },
    children: [
      jsx('h1', { style: { margin: 0, fontSize: 22, color: 'var(--ui-text-primary)' }, children: 'Prompt link' }),
      jsx('p', {
        style: { margin: 0 },
        children: '点链接会开新对话并预填提示词。这里管理链接要带的密钥，插件文件不用改。'
      }),
      jsxs('div', {
        style: {
          display: 'grid',
          gap: 8,
          padding: 16,
          border: '1px solid var(--ui-stroke-secondary)',
          borderRadius: 10
        },
        children: [
          jsx('div', { style: { fontSize: 12, color: 'var(--ui-text-tertiary)' }, children: '当前密钥' }),
          jsxs('div', {
            style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
            children: [
              jsx(Input, {
                value: draft,
                onChange: e => setDraft(e.target.value),
                spellCheck: false,
                style: { width: 260 }
              }),
              jsx(Button, { onClick: save, children: '保存' }),
              jsx(Button, { variant: 'secondary', onClick: regen, children: '重新生成' }),
              jsx(Button, { variant: 'ghost', onClick: copy, children: '复制当前' })
            ]
          }),
          jsx('div', {
            style: { fontSize: 12, color: 'var(--ui-text-tertiary)' },
            children: `已保存的密钥：${saved}${copied === saved ? '（已复制）' : ''}`
          })
        ]
      }),
      jsxs('div', {
        style: { display: 'grid', gap: 6 },
        children: [
          jsx('div', {
            style: { fontSize: 12, color: 'var(--ui-text-tertiary)' },
            children: '链接示例：把这个密钥填进生成链接的脚本'
          }),
          jsx('code', {
            style: { wordBreak: 'break-all', fontSize: 12, color: 'var(--ui-text-secondary)' },
            children: sample
          }),
          jsxs('div', {
            style: { fontSize: 12, color: 'var(--ui-text-tertiary)' },
            children: ['第二种写法：', jsx('code', { children: `hermes://prompt-link/go?text=<…>&k=${saved}` })]
          })
        ]
      })
    ]
  })
}

export default {
  id: ID,
  name: 'Prompt link',
  register(ctx) {
    ensureKey(ctx)
    ctx.register({ id: 'route-open', area: ROUTES_AREA, data: { path: ROUTE_OPEN }, render: () => jsx(Page, { ctx }) })
    ctx.register({ id: 'route-plugin', area: ROUTES_AREA, data: { path: ROUTE_PLUGIN }, render: () => jsx(Page, { ctx }) })
    ctx.register({
      id: 'palette-settings',
      area: PALETTE_AREA,
      data: {
        id: 'prompt-link-settings',
        label: 'Prompt link：密钥与说明',
        keywords: ['prompt-link', 'prompt', 'link', 'key', '密钥'],
        run: () => host.navigate(ROUTE_OPEN)
      }
    })
    startWatcher(ctx)
  }
}
