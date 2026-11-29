#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uIn;
uniform float uAmount;

void main() {
  vec3 c = texture(uIn, vUv).rgb;
  fragColor = vec4(mix(c, 1.0 - c, uAmount), 1.0);
}
