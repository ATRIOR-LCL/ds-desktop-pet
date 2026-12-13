import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { entry, type Manifest } from '../src/shared/contracts.ts'
import { openModel } from '../src/main/model-files.ts'

test('少女版入口、中文与空格、字节范围、参数组、无水印控制', () => {
  const model = openModel('.local-model')
  const m = model.manifest
  assert.equal(model.files.length, 19)
  assert.equal(new Set(m.FileReferences.Expressions.map((e) => e.Name)).size, 14)
  assert.deepEqual(m.Groups.find((g) => g.Name === 'EyeBlink')?.Ids, ['ParamEyeLOpen', 'ParamEyeROpen'])
  assert.deepEqual(m.Groups.find((g) => g.Name === 'LipSync')?.Ids, ['ParamMouthOpenY'])
  for (const file of model.files) {
    assert.deepEqual(Buffer.from(model.read(file)), readFileSync(join('.local-model', file)))
    assert(!file.includes('水印'))
  }
  assert(m.FileReferences.Expressions.some((e) => e.Name === 'O O'))
  assert(m.FileReferences.Expressions.some((e) => e.Name === '》《'))
  for (const file of ['../package.json', '/etc/hosts', 'C:\\Windows', 'EXP/没注册.exp3.json', 'pet.json']) {
    assert.throws(() => model.read(file), /未引用/)
  }
})
test('拒绝清单中的越界、缺失、重复项、无效参数和链接逃逸', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'pet-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const root = join(dir, 'model')
  const source = openModel('.local-model')
  for (const file of source.files) {
    const path = join(root, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, new Uint8Array(source.read(file)))
  }
  function change(edit: (m: Manifest) => void) {
    const m = structuredClone(source.manifest)
    edit(m)
    writeFileSync(join(root, entry), JSON.stringify(m))
  }
  for (const path of ['../private', '/abs', 'a/../b', 'a\\b', 'C:/private', 'EXP//x']) {
    change((m) => (m.FileReferences.Moc = path))
    assert.throws(() => openModel(root), /无效/)
  }
  change((m) => (m.FileReferences.Moc = '丢失.moc3'))
  assert.throws(() => openModel(root), /丢失.moc3/)
  change((m) => (m.FileReferences.Expressions[2].Name = m.FileReferences.Expressions[1].Name))
  assert.throws(() => openModel(root), /唯一/)
  change((m) => (m.Groups.find((g) => g.Name === 'LipSync')!.Ids = []))
  assert.throws(() => openModel(root), /LipSync/)
  change(() => {})
  const opened = openModel(root)
  const file = source.manifest.FileReferences.Moc
  rmSync(join(root, file))
  const outside = join(dir, 'outside')
  writeFileSync(outside, 'private')
  try {
    symlinkSync(outside, join(root, file), 'file')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EPERM') return t.diagnostic('无创建文件符号链接权限')
    throw e
  }
  assert.throws(() => opened.read(file), /越界/)
  assert.throws(() => openModel(root), /越界/)
})
