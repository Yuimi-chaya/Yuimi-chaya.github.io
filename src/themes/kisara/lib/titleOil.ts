// Render only the visible window. The 2D compositor owns the glyph, rim and enchantment.
const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D palette;
uniform vec4 windowRect;
uniform vec2 extent;
uniform float t, fill;

void main() {
  vec2 p = windowRect.xy + uv * windowRect.zw;
  vec2 q = p * (6.6 / extent.y);
  float a = q.x + 1.37 * sin(q.y * 1.22 + t) + .68 * sin(q.x * .91 - q.y - t);
  float b = q.y + 1.15 * cos(q.x * 1.13 - t * .73) + .62 * cos(q.y + q.x * .8 + t);
  float curl = .86 * sin(a * 1.5 + b * 1.16 - t);
  float x = a + .63 * cos(b * 2.08 + t * .82 + curl);
  float y = b + .59 * sin(a * 2.36 - t * .57 + curl);
  float h = .5 + .24 * sin(x * 2. + y * 1.3 + t)
    + .19 * cos(y * 2.7 - x - t) + .07 * sin(x * 4.3 + y * 3.7);
  float diagonal = (p.x + extent.y - p.y) / (extent.x + extent.y);
  float arrival = clamp(diagonal + (h - .5) * .27, .1, .9);
  float dye = clamp((fill * .86 + .1 - arrival) / .06, 0., 1.);

  // Integrate the reflection across a pixel where tightly folded highlights converge.
  vec2 st = (vec2(h, dye) * vec2(255., 63.) + .5) / vec2(256., 64.);
  vec2 spread = fwidth(st) * .29;
  vec3 film = .5 * texture(palette, st).rgb
    + .25 * (texture(palette, st - spread).rgb + texture(palette, st + spread).rgb);
  // A moving reflection fades on the far side of each fold.
  float light = .5 + .5 * sin(a * 1.3 - b * .7 + t * .63);
  film *= mix(.55 + .54 * light, 1., smoothstep(0., .5, dye));
  color = vec4(film, 1.);
}`;

// Carry fractional refresh intervals across frames, including on 90/144 Hz displays.
export function nextOilFrame(timestamp: number, due: number, interval: number) {
  if (!Number.isFinite(interval)) return Infinity;
  if (!interval || !due || Math.abs(timestamp - due) >= interval) return timestamp + interval;
  return due + interval;
}

export function createTitleOilRenderer(colors: Uint32Array) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: false, antialias: false, depth: false, stencil: false,
    failIfMajorPerformanceCaveat: true
  });
  if (!gl) return null;
  const program = gl.createProgram();
  if (!program) return null;
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn("Kisara oil shader", gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  const texture = gl.createTexture();
  if (!texture) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE,
    new Uint8Array(colors.buffer, colors.byteOffset, colors.byteLength));
  const rect = gl.getUniformLocation(program, "windowRect");
  const extent = gl.getUniformLocation(program, "extent");
  const time = gl.getUniformLocation(program, "t");
  const progress = gl.getUniformLocation(program, "fill");
  return {
    draw(width: number, height: number, x: number, y: number, w: number, h: number,
      paddedWidth: number, paddedHeight: number, timestamp: number, fill: number) {
      if (gl.isContextLost()) return null;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      gl.uniform4f(rect, x, y, w, h);
      gl.uniform2f(extent, paddedWidth, paddedHeight);
      gl.uniform1f(time, timestamp * .000105);
      gl.uniform1f(progress, fill);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return canvas;
    },
    destroy() {
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
    }
  };
}
