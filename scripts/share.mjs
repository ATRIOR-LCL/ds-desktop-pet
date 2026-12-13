import { createHash } from 'node:crypto'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync
} from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { buffer } from 'node:stream/consumers'
import { crc32 } from 'node:zlib'
import { fromBufferPromise, openPromise } from 'yauzl'

const sdkName = 'CubismSdkForWeb-5-r.5'
const sdkHash = '67064a7fb1812cf502f5c4a03bfe12cc638c75a621bb4acf06bb28763df06ba0'
const utf8 = new TextDecoder('utf-8', { fatal: true })
const gb = new TextDecoder('gb18030', { fatal: true })

// Some Windows archives carry a Unicode Path field alongside a GBK filename.
function filename(entry) {
  const bytes = entry.fileNameRaw
  const unicode = entry.extraFields.find((f) => f.id === 0x7075)?.data
  if (unicode?.length > 5 && unicode[0] === 1 && unicode.readUInt32LE(1) === crc32(bytes))
    return utf8.decode(unicode.subarray(5))
  try {
    return utf8.decode(bytes)
  } catch (error) {
    if (entry.generalPurposeBitFlag & 0x800) throw error
    return gb.decode(bytes)
  }
}

export function checkPath(name) {
  if (
    typeof name !== 'string' ||
    /[\\:\x00-\x1f]/.test(name) ||
    name.split('/').some((p) => !p || /[. ]$/.test(p) || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(p))
  )
    throw Error('不安全的资源路径 ' + name)
  return name
}

function zipFiles(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.') && /\.zip$/i.test(e.name))
    .map((e) => join(dir, e.name))
}

export function archives(root) {
  const share = join(root, 'share')
  const top = zipFiles(share)
  const isSdk = (path) => /^(CubismSdkForWeb.*|sdk)\.zip$/i.test(basename(path))
  return {
    model: [...top.filter((f) => !isSdk(f)), ...zipFiles(join(share, 'model'))],
    sdk: [...top.filter(isSdk), ...zipFiles(join(share, 'sdk'))]
  }
}

// Index the ZIP without expanding it. Only requested entries are inflated.
async function index(zip) {
  if (zip.entryCount > 4096) throw Error('ZIP 条目过多')
  const files = new Map()
  for await (const e of zip.eachEntry()) {
    const name = filename(e)
      .replaceAll('\\', '/')
      .replace(/^(?:\.\/)+/, '')
    if (!name) continue
    checkPath(name.replace(/\/$/, ''))
    if (((e.externalFileAttributes >>> 16) & 0xf000) === 0xa000) throw Error('ZIP 含符号链接 ' + name)
    if (name.endsWith('/') || name.split('/').some((p) => p === '__MACOSX' || p.startsWith('._'))) continue
    if (files.has(name)) throw Error('ZIP 文件名重复 ' + name)
    files.set(name, e)
  }
  let remaining = 128 * 1024 * 1024
  async function read(name) {
    const e = files.get(name)
    if (!e) throw Error('ZIP 缺少文件 ' + name)
    if (e.isEncrypted()) throw Error('不支持加密文件 ' + name)
    if (e.uncompressedSize > 64 * 1024 * 1024 || e.uncompressedSize > remaining)
      throw Error('解压资源过大 ' + name)
    remaining -= e.uncompressedSize
    const data = await buffer(await zip.openReadStreamPromise(e))
    if (data.length !== e.uncompressedSize || crc32(data) !== e.crc32) throw Error('ZIP 校验失败 ' + name)
    return data
  }
  return { names: [...files.keys()], read }
}

export async function withModelZip(file, consume) {
  const zip = await openPromise(file, { autoClose: false, decodeStrings: false })
  try {
    const { names, read } = await index(zip)
    const entries = names.filter((n) => /(^|\/)大肥鱼\.model3\.json$/.test(n))
    if (entries.length !== 1) throw Error('ZIP 中应有且仅有一个 大肥鱼.model3.json')
    const prefix = entries[0].slice(0, entries[0].lastIndexOf('/') + 1)
    const expressions = names
      .filter((n) => n.startsWith(prefix + 'EXP/'))
      .map((n) => n.slice(prefix.length + 4))
    await consume((name) => read(prefix + checkPath(name)), expressions)
  } finally {
    zip.close()
  }
}

export async function prepareSdk(root, files, work) {
  const dest = join(root, 'vendor/cubism')
  if (existsSync(dest) || !files.length) return
  if (files.length > 1) throw Error('请在 share/ 中只保留一份官方 Web SDK ZIP')
  // Core and Framework are executable code. Only install the verified official archive.
  if (lstatSync(files[0]).size > 32 * 1024 * 1024) throw Error('SDK ZIP 大小异常')
  const data = readFileSync(files[0])
  if (createHash('sha256').update(data).digest('hex') !== sdkHash)
    throw Error('SDK 校验失败，请使用官方原版 ' + sdkName + '.zip，或按 CONTRIBUTING.md 手动安装')
  const zip = await fromBufferPromise(data, { decodeStrings: false })
  const stage = join(work, 'cubism')
  try {
    const { names, read } = await index(zip)
    for (const name of names) {
      if (!name.startsWith(sdkName + '/')) throw Error('SDK 目录异常')
      const target = join(stage, name.slice(sdkName.length + 1))
      mkdirSync(dirname(target), { recursive: true })
      writeFileSync(target, await read(name), { flag: 'wx' })
    }
    mkdirSync(dirname(dest), { recursive: true })
    renameSync(stage, dest)
    console.log('✓ 已从本地 ZIP 安装 Cubism SDK for Web 5-r.5')
  } finally {
    zip.close()
  }
}
