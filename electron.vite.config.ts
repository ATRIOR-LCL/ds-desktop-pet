import { defineConfig } from 'electron-vite'
import { resolve } from 'node:path'
import { copyFileSync, cpSync, mkdirSync } from 'node:fs'

const publicDir = resolve('.checks/public')
const sdk = resolve('vendor/cubism')
mkdirSync(publicDir, { recursive: true })
cpSync(resolve('assets/icons/web'), resolve(publicDir, 'icons'), { recursive: true })
copyFileSync(resolve(sdk, 'Core/live2dcubismcore.min.js'), resolve(publicDir, 'core.js'))
cpSync(resolve(sdk, 'Framework/Shaders/WebGL'), resolve(publicDir, 'shaders'), { recursive: true })

export default defineConfig({
  main: {},
  preload: {},
  renderer: {
    publicDir,
    resolve: { alias: { '@framework': resolve(sdk, 'Framework/src') } },
    server: {
      host: '127.0.0.1',
      fs: { allow: [resolve('src'), resolve('node_modules'), publicDir, resolve(sdk, 'Framework/src')] }
    },
    plugins: [
      {
        name: 'local-cubism-core',
        transformIndexHtml: (html) => html.replace('<title>', '<script src="./core.js"></script><title>')
      }
    ]
  }
})
