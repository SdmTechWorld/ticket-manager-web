import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { build, createServer } from 'vite'

test('le bouton shadcn conserve la sémantique native et les attributs accessibles', async () => {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  try {
    const { Button } = await server.ssrLoadModule('/src/components/ui/button.tsx')
    const html = renderToStaticMarkup(
      createElement(
        Button,
        {
          variant: 'ghost',
          'aria-pressed': true,
          type: 'button',
          disabled: true,
          className: 'h-auto',
        },
        'Fondations',
      ),
    )
    assert.match(html, /^<button /)
    assert.match(html, /type="button"/)
    assert.match(html, /aria-pressed="true"/)
    assert.match(html, /disabled=""/)
    assert.match(html, /h-auto/)
    assert.doesNotMatch(html, /\bh-9\b/)
    assert.match(html, />Fondations<\/button>/)
  } finally {
    await server.close()
  }
})

test('le CSS de production contient les états de sélection et de focus', async () => {
  const result = await build({ logLevel: 'silent', build: { write: false } })
  const css = [result]
    .flat()
    .flatMap((bundle) => bundle.output)
    .filter((asset) => asset.fileName.endsWith('.css'))
    .map((asset) => asset.source)
    .join('')
  assert.ok(css.includes('aria-pressed\\:bg-secondary'))
  assert.ok(css.includes('focus-visible\\:ring-ring'))
  assert.doesNotMatch(css, /@theme|@import "tailwindcss"/)
})
