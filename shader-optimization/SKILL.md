---
name: shader-optimization
description: Write, simplify or review GPU shaders for lower per-pixel cost. Use for GLSL, WGSL or HLSL math, sampling, branching and precision trade-offs while preserving the intended look.
---

# Shader optimization

Start at the output and trace what it actually consumes. A disk mask may need only a comparison, a soft rim needs a distance profile, and a spiral needs angular phase. The same polar helper can be redundant in one path and essential in another.

Establish the target stage, language, precision, input ranges and visible invariants from the caller and shader. Preserve bindings, alpha convention, color encoding, animation and quality unless the request allows changes. With only a snippet, state the assumptions that affect the answer. For review, give findings and candidate edits without modifying files.

## Find work to remove

- Follow execution frequency through passes, covered pixels, samples and loop iterations. Prioritize a repeated expensive operation in the dominant pass. If timing is missing, label the suspected bottleneck.
- Delete unused outputs and reuse existing intermediates first. Move loop invariants out. Compute a shared rotation once per draw when the host can supply it. Account for new uploads, varyings and texture traffic.
- Move math to vertices only when interpolation gives the intended result. A constant affine UV transform commutes with ordinary interpolation. Normalizing, evaluating noise or computing radial falloff before interpolation can change the interior even when every vertex matches.
- Separate algebraic simplifications from bug fixes and visual approximations. If the reference is wrong, show a failing input and establish the intended baseline before comparing speed. Keep approximations optional when fidelity is unspecified.

## Identify the limiting work

When the cause is uncertain, change one cost at a time in a diagnostic variant. Try fewer covered pixels at fixed sample count per pixel, a shorter loop, or a cheaper filter. Keep downstream work live and check what the compiler removed. A timing response narrows the search. Resolution sensitivity alone cannot distinguish shading from render-target traffic.

Follow the links for the affected work.

- [Texture filtering and render passes](references/filtering.md) for blur, repeated lookups, packed maps, bandwidth, overdraw and post-processing.
- [Loops and precision](references/loops.md) for ray marching, iterative effects, register pressure, noise octaves and reduced precision.

## Choose the narrow operation

Examples use GLSL conventions. Adapt matrix order, types and sampling rules to the actual target.

**Geometry.** For rotation alone, use the following with radians and column vectors.

```glsl
vec2 rotateAround(vec2 p, vec2 pivot, float angle) {
    float c = cos(angle), s = sin(angle);
    return pivot + mat2(c, s, -s, c) * (p - pivot);
}
```

Check the fixed pivot and a quarter turn of +X. Screen Y direction and inverse UV sampling affect apparent direction. Preserve aspect correction. If retaining polar math, reconstruct both components from the same angle, define the center and check the wrap seam.

For a cone test with unit vectors and a half-angle in `[0, π]`, replace `acos(clamp(dot(a,b), -1.0, 1.0)) < limit` with `clamp(dot(a,b), -1.0, 1.0) > cosLimit`. Precompute the cosine when shared. Preserve strictness and test grazing directions. Keep the angle if the falloff is linear in radians.

**Distance.** Replace `length(p) < r` with `dot(p,p) < r*r` for nonnegative radii when squares fit the working precision. Test near the threshold. Squaring both edges of a smoothstep changes its curve. If distance is already needed, reuse it for direction with the intended zero-length fallback. For direction alone consider `p * inversesqrt(dot(p,p))` only for positive representable squared lengths. Prefer a clear built-in when the compiler already emits equivalent code.

**Color.** For a saturation control defined as scaling distance from neutral in linear RGB with Rec. 709 primaries, use

```glsl
vec3 adjustSaturation(vec3 rgb, float amount) {
    float y = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
    return mix(vec3(y), rgb, amount);
}
```

Zero gives gray, one gives identity, extrapolation may leave gamut. Keep exact HSV controls when required. Rotation around the RGB gray axis preserves neutrals but can change weighted luminance and produce negative channels. Check automatic texture decoding and framebuffer encoding before adding conversions. Squaring and square root approximate gamma 2 and cannot replace exact sRGB transfer. Preserve HDR headroom.

Combine consecutive affine color operations once per parameter change. For `y = A*x + a` followed by `z = B*y + b`, use `(B*A)*x + (B*a + b)`. Stop at transfer functions, clamps, alpha division or intermediate quantization. Compare near black and at the brightest input.

**Noise.** For reusable fields, compare a baked tile against procedural work. Check dimension, period, sampler wrap, filtering, mip levels, data encoding, bandwidth and animation loops. A fixed source stabilizes texels but filtering and precision can still differ. When assets are unavailable or repetition is visible, try value noise for a smooth random field. In 2D interpolate four shared lattice values along each axis using `f = fract(p)` and weights `f*f*(3.0-2.0*f)`. Keep cellular structure when the effect depends on it. Inspect the smallest visible octave in motion before removing detail or changing the noise family.

**Branches.** Use a ternary for discrete choice and `mix` for blending. Arithmetic selection can evaluate both paths and propagate invalid values. Compare coherent regions with interleaved expensive paths. For implicit texture derivatives in divergent fragment control flow, compute gradients in uniform control flow and use supported explicit-gradient sampling, or keep the sample outside. Check mip transitions and edge quality.

## Verify the result

Compile the affected variants when possible. Compare matched frames at fixed seeds, times, camera and resolution, including motion and the relevant boundary cases above. Inspect difference images or numeric errors against the requested tolerance. For speed claims compare repeated warmed GPU timings of the affected pass on the target device under the same workload. Include any new passes and host work in the end-to-end comparison. Distinguish source cleanup, measured speedup and untested hypotheses. Report the change, evidence and any remaining visual or integration risk. Keep the simpler original if a more complex rewrite has no demonstrated benefit.
