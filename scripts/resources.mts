import { mkdirSync, writeFileSync, statSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { openModel } from '../src/main/model-files.ts'

const model = openModel('.local-model')
for (const file of model.files) {
  const target = join('out/model', file)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, new Uint8Array(model.read(file)))
}
openModel('out/model')
for (const file of [
  'main/index.js',
  'preload/index.js',
  'renderer/index.html',
  'renderer/core.js',
  ...readdirSync('vendor/cubism/Framework/Shaders/WebGL').map((f) => 'renderer/shaders/' + f)
]) {
  if (!statSync(join('out', file)).size) throw Error(file)
}
console.log('✓ 已验证构建目录和模型引用')
