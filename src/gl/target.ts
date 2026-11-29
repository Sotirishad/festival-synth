// An off-screen image a module can draw into (framebuffer + texture).
// Like a patch cable's signal: one module writes it, the next one reads it.

export interface RenderTarget {
  fbo: WebGLFramebuffer;
  texture: WebGLTexture;
  width: number;
  height: number;
  /** Recreate the texture if the size changed. */
  resize(width: number, height: number): void;
}

let floatSupport: boolean | null = null;

/** Half-float (smooth gradients, no banding) when the GPU can render to it, else 8-bit. */
function useFloat(gl: WebGL2RenderingContext): boolean {
  if (floatSupport === null) floatSupport = !!gl.getExtension('EXT_color_buffer_float');
  return floatSupport;
}

export function createTarget(gl: WebGL2RenderingContext): RenderTarget {
  const fbo = gl.createFramebuffer()!;
  const texture = gl.createTexture()!;
  const target: RenderTarget = {
    fbo,
    texture,
    width: 0,
    height: 0,
    resize(width, height) {
      if (width === target.width && height === target.height) return;
      target.width = width;
      target.height = height;
      const hf = useFloat(gl);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(
        gl.TEXTURE_2D, 0, hf ? gl.RGBA16F : gl.RGBA8, width, height, 0,
        gl.RGBA, hf ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null,
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
  };
  return target;
}

/** 1×1 black texture: what a module "sees" on an input with nothing patched into it. */
export function createBlackTexture(gl: WebGL2RenderingContext): WebGLTexture {
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  return tex;
}
