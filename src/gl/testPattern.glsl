#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform float uTime;
uniform vec2 uResolution;
uniform float uScale;
uniform float uHue;

vec3 hsv2rgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}

void main() {
  vec2 uv = vUv;
  uv.x *= uResolution.x / uResolution.y;
  float a = sin(uv.x * uScale * 6.2831 + uTime);
  float b = sin(uv.y * uScale * 6.2831 - uTime * 0.7);
  float v = 0.5 + 0.5 * a * b;
  fragColor = vec4(hsv2rgb(vec3(uHue + v * 0.3, 0.8, v)), 1.0);
}
