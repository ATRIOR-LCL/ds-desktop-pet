import { existsSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { openModel } from '../src/main/model-files.ts'

if (process.argv.includes('--prepare') && (!existsSync('.local-model') || !existsSync('vendor/cubism'))) {
  const result = spawnSync(process.execPath, ['scripts/prepare-model.mjs', '--startup'], { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(1)
}
const sdkInfo = 'vendor/cubism/cubism-info.yml'
if (!existsSync('vendor/cubism')) {
  console.error('缺少 SDK，请将官方 CubismSdkForWeb-5-r.5.zip 放入 share/ 后运行 npm run setup')
  process.exitCode = 1
} else if (!existsSync(sdkInfo) || !/^version: 5-r\.5\s*$/m.test(readFileSync(sdkInfo, 'utf8'))) {
  console.error('请使用同一官方 Cubism SDK for Web 5-r.5 压缩包内的 Core 与 Framework，保留 cubism-info.yml')
  process.exitCode = 1
} else console.log('✓ Cubism SDK for Web 5-r.5')
const required = [
  'Core/live2dcubismcore.min.js',
  'Core/live2dcubismcore.d.ts',
  'Framework/src/live2dcubismframework.ts',
  ...[
    'vertshadersrc',
    'vertshadersrcblend',
    'vertshadersrccopy',
    'vertshadersrcmasked',
    'vertshadersrcsetupmask'
  ].map((n) => 'Framework/Shaders/WebGL/' + n + '.vert'),
  ...[
    'alphablend',
    'colorblend',
    'copy',
    'maskinvertedpremultipliedalpha',
    'maskpremultipliedalpha',
    'premultipliedalpha',
    'premultipliedalphablend',
    'setupmask'
  ].map((n) => 'Framework/Shaders/WebGL/fragshadersrc' + n + '.frag')
]
for (const file of existsSync(sdkInfo) ? required : []) {
  if (existsSync('vendor/cubism/' + file)) {
    if (!file.includes('Shaders/')) console.log('✓', file)
  } else {
    console.error('缺少', file, '请解压官方 Cubism SDK for Web 5-r.5 到 vendor/cubism/')
    process.exitCode = 1
  }
}
try {
  const { manifest, files } = openModel('.local-model')
  console.log('✓ 模型文件', files.length, '表情', manifest.FileReferences.Expressions.length)
  for (const g of manifest.Groups) console.log('✓', g.Name, g.Ids.join(', '))
  for (const name of manifest.FileReferences.Textures) {
    const png = readFileSync('.local-model/' + name)
    if (png.toString('ascii', 1, 4) !== 'PNG') throw Error('PNG 无效 ' + name)
    console.log('✓', name, png.readUInt32BE(16), '×', png.readUInt32BE(20))
  }
} catch (e) {
  console.error(String(e), '请将少女版模型 ZIP 放入 share/ 后运行 npm run model:prepare')
  process.exitCode = 1
}
