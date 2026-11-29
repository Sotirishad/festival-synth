// Shared mix modes: how a module's own output combines with the image coming in.
// 0 replace, 1 crossfade, 2 add, 3 multiply, 4 difference, 5 lighten, 6 darken
vec3 mixWith(vec3 inCol, vec3 o, int mode, float amount) {
  vec3 r;
  if (mode == 0) r = o;
  else if (mode == 1) r = o;
  else if (mode == 2) r = inCol + o;
  else if (mode == 3) r = inCol * o;
  else if (mode == 4) r = abs(inCol - o);
  else if (mode == 5) r = max(inCol, o);
  else r = min(inCol, o);
  return clamp(mode == 0 ? r : mix(inCol, r, amount), 0.0, 1.0);
}
