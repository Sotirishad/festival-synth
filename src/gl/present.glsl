#version 300 es
precision highp float;

// Final pass: copy the chain's output image onto the screen.
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uImage;

void main() {
  fragColor = vec4(texture(uImage, vUv).rgb, 1.0);
}
