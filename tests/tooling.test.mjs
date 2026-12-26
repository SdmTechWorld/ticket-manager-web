import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ESLint } from 'eslint'
import * as prettier from 'prettier'
import ts from 'typescript'

const eslint = new ESLint()

test('ESLint bloque les hooks conditionnels et les types any explicites', async () => {
  const [result] = await eslint.lintText(
    'export function App({enabled}: any) { if (enabled) useState(0); return <div /> }',
    { filePath: 'src/App.tsx' },
  )
  const errors = result.messages
    .filter((message) => message.severity === 2)
    .map((message) => message.ruleId)
  assert.ok(errors.includes('react-hooks/rules-of-hooks'))
  assert.ok(errors.includes('@typescript-eslint/no-explicit-any'))
})

test('Prettier détecte le formatage incorrect et accepte sa correction', async () => {
  const options = { ...(await prettier.resolveConfig('src/main.tsx')), filepath: 'src/main.tsx' }
  const source = 'const title="Tickets";'
  assert.equal(await prettier.check(source, options), false)
  assert.equal(await prettier.format(source, options), "const title = 'Tickets'\n")
})

test('ESLint et Prettier ignorent les sorties générées', async () => {
  for (const path of ['dist/app.js', 'coverage/index.html', 'src/api/generated/client.ts']) {
    assert.equal(await eslint.isPathIgnored(path), true, path)
    assert.equal(
      (await prettier.getFileInfo(path, { ignorePath: '.prettierignore' })).ignored,
      true,
      path,
    )
  }
})

test('TypeScript refuse une valeur nulle pour une chaîne obligatoire', () => {
  const config = ts.readConfigFile('tsconfig.json', ts.sys.readFile)
  const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, process.cwd())
  const host = ts.createCompilerHost(options)
  const read = host.readFile
  host.readFile = (path) => (path === 'probe.ts' ? 'export const title: string = null' : read(path))
  const program = ts.createProgram(['probe.ts'], options, host)
  const diagnostics = program.getSemanticDiagnostics(program.getSourceFile('probe.ts'))
  assert.ok(diagnostics.some((error) => error.code === 2322))
})
