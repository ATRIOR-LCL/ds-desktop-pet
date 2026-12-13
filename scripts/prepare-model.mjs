import { readFileSync, readdirSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const src = join(root, '01大肥鱼+工程/大肥鱼-B站')
const out = join(root, '.local-model')
const read = file => JSON.parse(readFileSync(join(src, file), 'utf8'))
const model = read('大肥鱼.model3.json')
const refs = model.FileReferences
const ids = new Set(read(refs.DisplayInfo).Parameters.map(p => p.Id))
function verify(id) {
  if (!ids.has(id)) throw new Error('Unknown parameter: ' + id)
}
for (const group of model.Groups) {
  if (group.Name === 'EyeBlink') group.Ids = ['ParamEyeLOpen', 'ParamEyeROpen']
  if (group.Name === 'LipSync') group.Ids = ['ParamMouthOpenY']
  group.Ids.forEach(verify)
}
refs.Expressions = readdirSync(join(src, 'EXP')).sort()
  .filter(name => name.endsWith('.exp3.json') && !name.includes('水印'))
  .map(name => {
    const File = 'EXP/' + name
    for (const p of read(File).Parameters) verify(p.Id)
    return { Name: name.replace(/^\d+\s+|\.exp3\.json$/g, ''), File }
  })
for (const file of [refs.Moc, ...refs.Textures, refs.Physics, refs.DisplayInfo, ...refs.Expressions.map(e => e.File)]) {
  mkdirSync(dirname(join(out, file)), { recursive: true })
  copyFileSync(join(src, file), join(out, file))
}
writeFileSync(join(out, 'pet.model3.json'), JSON.stringify(model, null, 2) + '\n')
console.log('Prepared', refs.Expressions.length, 'expressions in', out)
