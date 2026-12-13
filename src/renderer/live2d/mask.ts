import {
  packAlpha,
  maskWidth as width,
  maskHeight as height,
  maskBytes,
  type Mask
} from '../../shared/hit-test'

// Downsample on the GPU before reading alpha. WebGL rows start at the bottom.
export function makeMask(gl: WebGL2RenderingContext) {
  const rgba = new Uint8Array(width * height * 4)
  const mask: Mask = { width, height, bits: new Uint8Array(maskBytes) }
  const buffer = gl.createFramebuffer()
  const color = gl.createRenderbuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
  gl.bindRenderbuffer(gl.RENDERBUFFER, color)
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, width, height)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color)
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('无法创建命中掩码')
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  return {
    mask,
    update() {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, buffer)
      gl.blitFramebuffer(
        0,
        0,
        gl.drawingBufferWidth,
        gl.drawingBufferHeight,
        0,
        0,
        width,
        height,
        gl.COLOR_BUFFER_BIT,
        gl.LINEAR
      )
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      return packAlpha(mask, rgba)
    },
    dispose() {
      gl.deleteFramebuffer(buffer)
      gl.deleteRenderbuffer(color)
    }
  }
}
