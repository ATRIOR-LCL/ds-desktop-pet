import { CubismUserModel } from '@framework/model/cubismusermodel'
import { CubismMatrix44 } from '@framework/math/cubismmatrix44'
import { CubismWebGLOffscreenManager } from '@framework/rendering/cubismoffscreenmanager'
import { entry, type Manifest, type Expression } from '../../shared/contracts'

const read = (file: string) => window.pet.readModelFile(file)
async function json<T>(file: string): Promise<T> {
  return JSON.parse(new TextDecoder().decode(await read(file)))
}

export class PetModel extends CubismUserModel {
  readonly expressions = new Map<string, Expression>()
  readonly indices = new Map<string, number>()
  private textures: WebGLTexture[] = []
  private matrix = new CubismMatrix44()
  constructor(private gl: WebGL2RenderingContext) {
    super()
  }

  async init() {
    const { FileReferences: refs } = await json<Manifest>(entry)
    this.loadModel(await read(refs.Moc), true)
    if (!this._model) throw Error('Core 无法加载 moc3')
    const physics = await read(refs.Physics)
    this.loadPhysics(physics, physics.byteLength)
    const core = this._model.getModel()
    const p = core.parameters
    const ranges = p.ids.map((id, i) => {
      this.indices.set(id, i)
      return { id, min: p.minimumValues[i], max: p.maximumValues[i], base: p.defaultValues[i] }
    })
    for (const { Name, File } of refs.Expressions) {
      const [param] = (await json<{ Parameters: Expression[] }>(File)).Parameters
      if (!this.indices.has(param.Id)) throw Error('找不到表情参数 ' + param.Id)
      this.expressions.set(Name, param)
    }
    const gl = this.gl
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE)
    if (window.pet.debug) console.log('MODEL', JSON.stringify({ max, canvas: core.canvasinfo, ranges }))
    this.createRenderer(gl.drawingBufferWidth, gl.drawingBufferHeight)
    this.getRenderer().startUp(gl)
    this.getRenderer().setIsPremultipliedAlpha(true)
    for (const [index, file] of refs.Textures.entries()) {
      const bytes = await read(file)
      const view = new DataView(bytes)
      if (Math.max(view.getUint32(16), view.getUint32(20)) > max) throw Error('纹理尺寸超出 GPU 上限 ' + max)
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), {
        premultiplyAlpha: 'premultiply',
        colorSpaceConversion: 'none'
      })
      try {
        const tex = gl.createTexture()
        this.textures.push(tex)
        gl.bindTexture(gl.TEXTURE_2D, tex)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap)
        if (gl.getError() !== gl.NO_ERROR) throw Error('纹理上传失败 ' + file)
        this.getRenderer().bindTexture(index, tex)
      } finally {
        bitmap.close()
      }
    }
    this._physics.stabilization(this._model)
    this.resize()
  }

  resize() {
    const { drawingBufferWidth: w, drawingBufferHeight: h } = this.gl
    const c = this._model.getModel().canvasinfo
    // Resting silhouette including the tail, measured on the 3326 × 4992 canvas.
    const s = 1.86 * Math.min(w / (c.CanvasWidth * 0.81), h / (c.CanvasHeight * 0.91))
    this.matrix.scale((s * c.PixelsPerUnit) / w, (s * c.PixelsPerUnit) / h)
    this.matrix.translate(
      (s * (c.CanvasOriginX - c.CanvasWidth * 0.556)) / w,
      (s * (c.CanvasHeight * 0.48 - c.CanvasOriginY)) / h
    )
    this.setRenderTargetSize(w, h)
  }

  draw(dt: number, values: Record<string, number>, additions: Map<string, number>) {
    const gl = this.gl
    this._model.loadParameters()
    for (const [id, value] of Object.entries(values)) {
      const i = this.indices.get(id)
      if (i !== undefined) this._model.setParameterValueByIndex(i, value)
    }
    for (const [id, value] of additions) this._model.addParameterValueByIndex(this.indices.get(id)!, value)
    this._physics.evaluate(this._model, dt)
    this._model.update()
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const targets = CubismWebGLOffscreenManager.getInstance()
    targets.beginFrameProcess(gl)
    this.getRenderer().setMvpMatrix(this.matrix)
    this.getRenderer().setRenderState(null!, [0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight])
    this.getRenderer().drawModel('./shaders/')
    targets.endFrameProcess(gl)
    targets.releaseStaleRenderTextures(gl)
  }

  override release() {
    for (const t of this.textures) this.gl.deleteTexture(t)
    super.release()
  }
}
