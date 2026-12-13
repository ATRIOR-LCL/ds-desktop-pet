export const entry = 'pet.model3.json'
export type Point = { x: number; y: number }
export type Manifest = {
  FileReferences: {
    Moc: string
    Physics: string
    DisplayInfo: string
    Textures: string[]
    Expressions: { Name: string; File: string }[]
  }
  Groups: { Name: string; Ids: string[] }[]
}
export type Expression = { Id: string; Value: number; Blend: 'Add' }
export type DragPhase = 'begin' | 'move' | 'end'
export interface PetState {
  paused: boolean
  hidden: boolean
  hideEars: boolean
  hideTail: boolean
  forced: boolean
}
export interface PetBridge {
  readModelFile(path: string): Promise<ArrayBuffer>
  debug: boolean
  local: boolean
  drag(phase: DragPhase): void
  setMask(bits: Uint8Array): void
  onCursor(listener: (point: Point) => void): () => void
  onState(listener: (state: PetState) => void): () => void
  openMenu(): void
}
declare global {
  interface Window {
    pet: PetBridge
  }
}
