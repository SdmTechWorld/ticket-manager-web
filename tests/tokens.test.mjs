import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const css = readFileSync('src/styles/tokens.css', 'utf8')
for (const [theme, declarations] of [
  ['clair', css.split('.dark {')[0]],
  ['sombre', css],
]) {
  const colors = new Map(
    Array.from(declarations.matchAll(/--([\w-]+):\s*#([\da-f]{6});/gi), ([, key, value]) => [
      key,
      value,
    ]),
  )

  function luminance(name) {
    const hex = colors.get(name)
    assert.ok(hex, name)
    const [r, g, b] = hex.match(/../g).map((pair) => {
      const channel = parseInt(pair, 16) / 255
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }

  function contrast(foreground, background, minimum) {
    const a = luminance(foreground)
    const b = luminance(background)
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    assert.ok(ratio >= minimum, foreground + ' / ' + background + ' = ' + ratio.toFixed(2))
  }

  test(theme + ' · les textes atteignent 4,5 et le focus 3 sur chaque surface', () => {
    for (const surface of ['background', 'card', 'accent', 'secondary']) {
      for (const ink of [
        'foreground',
        'muted-foreground',
        'accent-foreground',
        'secondary-foreground',
        'success-ink',
        'warning-ink',
        'destructive',
      ]) {
        contrast(ink, surface, 4.5)
      }
      contrast('ring', surface, 3)
      contrast('input', surface, 3)
    }
  })

  test(theme + ' · les surfaces colorées ont un texte et un focus contrastés', () => {
    for (const surface of ['inverse', 'inverse-end']) {
      contrast('inverse-foreground', surface, 4.5)
      contrast('inverse-ring', surface, 3)
    }
    contrast('primary-foreground', 'primary', 4.5)
    contrast('solid-foreground', 'success-ink', 4.5)
    contrast('solid-foreground', 'destructive', 4.5)
    for (const surface of ['inverse', 'inverse-end']) contrast('inverse-muted', surface, 4.5)
  })
}

test('le pas de grille et le corps du texte suivent la taille racine', () => {
  assert.match(css, /--spacing:\s*0\.25rem;/)
  assert.match(css, /--text-body:\s*1rem;/)
})
