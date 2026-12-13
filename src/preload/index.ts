import { contextBridge, ipcRenderer } from 'electron'
import type { PetBridge } from '../shared/contracts'

function subscribe<T>(channel: string, listener: (value: T) => void) {
  const callback = (_event: Electron.IpcRendererEvent, value: T) => listener(value)
  ipcRenderer.on(channel, callback)
  return () => {
    ipcRenderer.off(channel, callback)
  }
}
contextBridge.exposeInMainWorld('pet', {
  readModelFile: (path) => ipcRenderer.invoke('pet:read', path),
  drag: (phase) => ipcRenderer.send('pet:drag', phase),
  debug: process.argv.includes('--pet-debug'),
  local: process.argv.includes('--pet-local'),
  setMask: (bits) => ipcRenderer.send('pet:mask', bits),
  onCursor: (listener) => subscribe('pet:cursor', listener),
  onState(listener) {
    const off = subscribe('pet:state', listener)
    ipcRenderer.send('pet:ready')
    return off
  },
  openMenu: () => ipcRenderer.send('pet:menu')
} satisfies PetBridge)
