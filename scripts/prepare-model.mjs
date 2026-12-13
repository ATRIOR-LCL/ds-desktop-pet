import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openModel } from '../src/main/model-files.ts'
import { archives, checkPath, prepareSdk, withModelZip } from './share.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const out = join(root, '.local-model')
const startup = process.argv.includes('--startup')

async function adapt(read, expressions, stage) {
  const model = JSON.parse((await read('大肥鱼.model3.json')).toString('utf8').replace(/^\uFEFF/, ''))
  const refs = model.FileReferences
  const groups = { EyeBlink: ['ParamEyeLOpen', 'ParamEyeROpen'], LipSync: ['ParamMouthOpenY'] }
  for (const [Name, Ids] of Object.entries(groups)) {
    model.Groups ??= []
    const group = model.Groups.find((g) => g.Name === Name)
    if (group) group.Ids = Ids
    else model.Groups.push({ Target: 'Parameter', Name, Ids })
  }
  refs.Expressions = expressions
    .sort()
    .filter(
      (name) =>
        !name.includes('/') && !name.startsWith('._') && name.endsWith('.exp3.json') && !name.includes('水印')
    )
    .map((name) => ({ Name: name.replace(/^\d+\s+|\.exp3\.json$/g, ''), File: 'EXP/' + name }))
  if (refs.Expressions.length !== 14) throw Error('请检查少女版运行包中的 EXP 目录，需有 14 个可用表情')
  const files = [
    [refs.Moc, '.moc3'],
    [refs.Physics, '.physics3.json'],
    [refs.DisplayInfo, '.cdi3.json'],
    ...refs.Textures.map((f) => [f, '.png']),
    ...refs.Expressions.map((e) => [e.File, '.exp3.json'])
  ]
  for (const [file, extension] of files) {
    if (!checkPath(file).endsWith(extension)) throw Error('模型引用格式异常 ' + file)
    const data = await read(file)
    if (extension === '.moc3' && data.toString('ascii', 0, 4) !== 'MOC3') throw Error('moc3 文件无效 ' + file)
    if (extension === '.png' && (data.length < 24 || data.toString('hex', 0, 8) !== '89504e470d0a1a0a'))
      throw Error('PNG 文件无效 ' + file)
    if (extension === '.physics3.json') JSON.parse(data.toString('utf8'))
    const target = join(stage, file)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, data, { flag: 'wx' })
  }
  writeFileSync(join(stage, 'pet.model3.json'), JSON.stringify(model, null, 2) + '\n', { flag: 'wx' })
  openModel(stage)
}

async function prepareModel(zips, stage) {
  if (zips.length > 1) throw Error('检测到多份模型 ZIP，请在 share/ 和 share/model/ 中只保留一份')
  if (zips.length) {
    console.log('正在读取模型包', zips[0])
    await withModelZip(zips[0], (read, names) => adapt(read, names, stage))
  } else {
    const source = ['share/model', 'share/model/大肥鱼-B站', 'assets/live2d/deepseek-girl/大肥鱼-B站']
      .map((dir) => join(root, dir))
      .find((dir) => existsSync(join(dir, '大肥鱼.model3.json')))
    if (!source) throw Error('未找到少女版模型。请把工房的 01大肥鱼.zip 放入 share/，详见 CONTRIBUTING.md')
    const base = realpathSync(source)
    function read(file) {
      const path = join(base, checkPath(file))
      if (realpathSync(path) !== path || !lstatSync(path).isFile()) throw Error('模型文件越界 ' + file)
      return readFileSync(path)
    }
    await adapt(read, readdirSync(join(base, 'EXP')), stage)
  }
  // Publish only after validation. Explicit refresh keeps the previous directory intact.
  let backup
  if (existsSync(out)) {
    if (startup || !lstatSync(out).isDirectory()) throw Error('无法替换 .local-model，请检查目录类型')
    backup = join(mkdtempSync(join(root, '.checks', 'previous-')), 'model')
    renameSync(out, backup)
  }
  try {
    renameSync(stage, out)
  } catch (error) {
    if (backup) renameSync(backup, out)
    throw error
  }
  if (backup) console.log('旧运行副本已保留在', backup)
  console.log('✓ 已准备少女版模型和 14 个表情', out)
}

async function prepare() {
  const files = archives(root)
  mkdirSync(join(root, '.checks'), { recursive: true })
  const work = mkdtempSync(join(root, '.checks', 'prepare-'))
  try {
    if (startup) await prepareSdk(root, files.sdk, work)
    if (!startup || !existsSync(out)) await prepareModel(files.model, join(work, 'model'))
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}
prepare().catch((error) => {
  console.error('准备本地资源失败：' + error.message)
  process.exitCode = 1
})
