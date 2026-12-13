import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { join } from 'node:path'
import { buffer } from 'node:stream/consumers'
import { ZipFile } from 'yazl'
import { openModel } from '../src/main/model-files.ts'
import { checkPath } from '../scripts/share.mjs'

// Run the real CLI with a private asset root, without touching the developer's model.
function sandbox(t) {
  mkdirSync('.checks', { recursive: true })
  const dir = mkdtempSync('.checks/share-test-')
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'share'))
  for (const f of [
    'scripts/prepare-model.mjs',
    'scripts/share.mjs',
    'src/package.json',
    'src/main/model-files.ts',
    'src/shared/contracts.ts'
  ]) {
    cpSync(f, join(dir, f))
  }
  function run(...args) {
    const result = spawnSync(process.execPath, ['scripts/prepare-model.mjs', ...args], {
      cwd: dir,
      encoding: 'utf8'
    })
    if (result.error) throw result.error
    return result
  }
  return { dir, run, zipPath: join(dir, 'share/01大肥鱼.zip'), out: join(dir, '.local-model') }
}

async function modelZip(change = () => {}) {
  const source = openModel('.local-model')
  const manifest = source.manifest
  const refs = manifest.FileReferences
  const expressions = refs.Expressions
  delete refs.Expressions
  for (const g of manifest.Groups) g.Ids = []
  change(manifest)
  const zip = new ZipFile()
  const dir = '外层 目录/大肥鱼-B站/'
  const contents = buffer(zip.outputStream)
  zip.addBuffer(Buffer.from(JSON.stringify(manifest)), dir + '大肥鱼.model3.json')
  for (const name of [...source.files.slice(1, 5), ...expressions.map((e) => e.File)]) {
    zip.addBuffer(Buffer.from(source.read(name)), dir + name)
  }
  zip.addBuffer(Buffer.from('excluded'), dir + 'EXP/13 水印消除.exp3.json')
  zip.addBuffer(Buffer.from('excluded'), '工程/测试.psd')
  zip.addBuffer(Buffer.from('excluded'), '__MACOSX/大肥鱼.model3.json')
  zip.end()
  return contents
}

test('从多层中文 ZIP 生成与原模型一致的 19 个文件，重复启动复用缓存', async (t) => {
  const { run, out, zipPath } = sandbox(t)
  writeFileSync(zipPath, await modelZip())
  const result = run('--startup')
  assert.equal(result.status, 0, result.stderr)
  const model = openModel(out)
  const expected = openModel('.local-model')
  assert.deepEqual(model.manifest, expected.manifest)
  for (const name of expected.files) assert.deepEqual(model.read(name), expected.read(name))
  assert.equal(
    readdirSync(out, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length,
    19
  )
  writeFileSync(zipPath, 'not a zip')
  assert.equal(run('--startup').status, 0)
  assert.notEqual(run().status, 0)
  assert.deepEqual(openModel(out).manifest, expected.manifest)
})

test('拒绝危险的清单引用，失败不生成半成品', async (t) => {
  const { run, out, zipPath, dir } = sandbox(t)
  writeFileSync(zipPath, await modelZip((m) => (m.FileReferences.Moc = '../outside.moc3')))
  assert.match(run().stderr, /不安全/)
  assert(!existsSync(out))
  assert.deepEqual(readdirSync(join(dir, '.checks')), [])
  for (const path of ['/abs', 'a/../x', 'a\\b', 'C:/x', '/', 'a//b', 'x./y', 'NUL.txt', './file']) {
    assert.throws(() => checkPath(path), /不安全/)
  }
})

test('拒绝压缩包内符号链接，重复 ZIP 不自动选择，未校验 SDK 不执行', async (t) => {
  const { dir, run, zipPath } = sandbox(t)
  const zip = new ZipFile()
  const data = buffer(zip.outputStream)
  zip.addBuffer(Buffer.from('elsewhere'), 'link', { mode: 0o120777 })
  zip.end()
  writeFileSync(zipPath, await data)
  assert.match(run().stderr, /符号链接/)
  writeFileSync(join(dir, 'share/model.zip'), '')
  assert.match(run().stderr, /多份模型/)
  writeFileSync(join(dir, 'share/CubismSdkForWeb-5-r.5.zip'), '')
  assert.match(run('--startup').stderr, /SDK 校验失败/)
  assert(!existsSync(join(dir, 'vendor/cubism')))
})
