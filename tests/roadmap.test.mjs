import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { parseRoadmap } from '../src/roadmap.ts'

const read = (path) => readFileSync(path, 'utf8')
const specs = Object.fromEntries(
  readdirSync('docs/specs').map((file) => ['specs/' + file, read('docs/specs/' + file)]),
)
const phases = parseRoadmap(read('docs/TASKS.md'), specs)

test('14 phases, 64 identifiants ordonnés et critères associés', () => {
  assert.equal(Object.keys(specs).length, 14)
  assert.equal(phases.length, 14)
  phases.forEach(({ tasks, goal }, index) => {
    assert.ok(goal)
    assert.equal(tasks.length, index === 13 ? 1 : index === 12 ? 3 : 5)
    tasks.forEach(({ id, criterion }, i) => {
      assert.equal(id, 'P' + (index + 1) + '-0' + (i + 1))
      assert.ok(criterion, id)
    })
  })
})

test('signale une spécification manquante', () => {
  assert.throws(() => parseRoadmap(read('docs/TASKS.md'), {}), /specs\//)
})

test('les liens Markdown locaux ont une cible', () => {
  const files = readdirSync('docs', { recursive: true }).filter((f) => f.endsWith('.md'))
  for (const file of ['README.md', 'AGENTS.md', ...files.map((f) => 'docs/' + f)]) {
    for (const [, path] of read(file).matchAll(/\]\((?!https?:)([^)#]+)/g)) {
      assert.ok(existsSync(resolve(dirname(file), path)), file + ' → ' + path)
    }
  }
})
