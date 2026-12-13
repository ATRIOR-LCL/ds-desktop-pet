import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { entry, type Manifest, type Expression } from '../shared/contracts.ts'

export function openModel(dir: string) {
  const root = resolve(dir)
  if (lstatSync(root).isSymbolicLink()) throw Error('模型目录不能是符号链接')
  const base = realpathSync(root)
  function checked(file: string) {
    if (
      typeof file !== 'string' ||
      /[\\:\0]/.test(file) ||
      file.split('/').some((part) => !part || part === '.' || part === '..')
    ) {
      throw Error('无效的模型路径 ' + file)
    }
    const path = join(base, file)
    if (realpathSync(path) !== path || !lstatSync(path).isFile()) throw Error('模型文件越界 ' + file)
    return path
  }
  const manifest: Manifest = JSON.parse(readFileSync(checked(entry), 'utf8'))
  const r = manifest.FileReferences
  const files = [entry, r.Moc, r.Physics, r.DisplayInfo, ...r.Textures, ...r.Expressions.map((e) => e.File)]
  const allowed = new Set(files)
  if (
    !r.Textures.length ||
    files.length !== allowed.size ||
    r.Expressions.length !== 14 ||
    new Set(r.Expressions.map((e) => e.Name)).size !== 14 ||
    r.Expressions.some((e) => !e.Name || /水印/.test(e.Name + e.File))
  )
    throw Error('请检查入口、纹理和 14 个唯一表情')
  files.forEach(checked)
  function read(file: string) {
    if (!allowed.has(file)) throw Error('未引用的文件 ' + file)
    const data = readFileSync(checked(file))
    return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer
  }
  const ids = new Set(
    JSON.parse(readFileSync(checked(r.DisplayInfo), 'utf8')).Parameters.map((p: Expression) => p.Id)
  )
  for (const [group, expected] of Object.entries({
    EyeBlink: ['ParamEyeLOpen', 'ParamEyeROpen'],
    LipSync: ['ParamMouthOpenY']
  })) {
    const actual = manifest.Groups.find((g) => g.Name === group)?.Ids
    if (
      !actual ||
      actual.length !== expected.length ||
      expected.some((id) => !ids.has(id) || !actual.includes(id))
    )
      throw Error('参数组异常 ' + group)
  }
  const permitted = /^(PARAM_EXP[1-8]|Paramcol_[12])$/
  for (const { File } of r.Expressions) {
    const params: Expression[] = JSON.parse(readFileSync(checked(File), 'utf8')).Parameters
    if (
      params.length !== 1 ||
      params.some(
        (p) => !ids.has(p.Id) || !permitted.test(p.Id) || p.Blend !== 'Add' || !Number.isFinite(p.Value)
      )
    )
      throw Error('表情异常 ' + File)
  }
  return { files, manifest, read }
}
