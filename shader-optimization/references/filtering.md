# Texture filtering and render passes

## Reduce a convolution

Check the weights, sample grid, boundary rule and any nonlinear work per tap. For a separable kernel `K(x,y) = h(x)*v(y)`, evaluate horizontal then vertical filters. A 9×9 binomial blur goes from 81 samples per output to 9 + 9 at equal resolution. Budget the extra render target, intermediate precision, readback by the next pass and pass transition. A small kernel may be cheaper in one pass. Depth-dependent bilateral weights generally break separability.

With linear filtering, merge adjacent same-sign weights `a,b` at texel offsets `i,i+1`. Sample at `i + b/(a+b)` with weight `a+b`. Skip two zero weights. Keep opposite signs separate. The identity follows by expanding linear interpolation. It requires the same source level and addressing and linear accumulation without per-tap transforms.

For the centered 1D weights `[1,8,28,56,70,56,28,8,1]/256`, pair offsets 1 and 2, then 3 and 4, mirroring each pair. The GLSL ES 3.00 function below takes a texel-center UV and a unit axis in texels, either (1,0) or (0,1). Use a linear sampler at level zero. Keep both fetched values and arithmetic wide: a constant HDR channel of 256 must stay 256, but the unnormalized sum reaches 65536, beyond finite binary16 range. Check the intermediate render target too.

```glsl
precision highp float;

vec4 blur9(highp sampler2D src, vec2 uv, vec2 axis) {
    vec2 d = axis / vec2(textureSize(src, 0));
    vec2 nearTap = d * (4.0 / 3.0);
    vec2 farTap = d * (28.0 / 9.0);
    vec4 sum = 70.0 * textureLod(src, uv, 0.0);
    sum += 84.0 * (textureLod(src, uv-nearTap, 0.0)
                 + textureLod(src, uv+nearTap, 0.0));
    sum +=  9.0 * (textureLod(src, uv-farTap, 0.0)
                 + textureLod(src, uv+farTap, 0.0));
    return sum / 256.0;
}
```

This yields 5 + 5 filtered lookups for the two passes. Hardware interpolation can round differently. Do not equate lookup count with memory transactions or speed. A fractional resampling origin can make two adjacent filtered taps span three texels. Keep the original in that case unless a new kernel is derived. Check a flat field, isolated impulses at center and edge, checkerboard, odd dimensions and transparent saturated edges. Match the original alpha and color space at each stage.

## Reduce reads and writes

- Reuse a sample across channels when coordinates, gradients, sampler state, texture view and mip choice agree. Pack scalar maps only if resolution, UVs, filtering, color encoding, mip generation and update schedules agree. Check compression error and the actual bytes of the new format.
- For minification, compare prefiltered mips with repeated reads. Preserve special reductions such as min depth or coverage. When repeating UVs, prefer sampler wrap over manual `fract` where equivalent. With manual wrapping, derive gradients before the discontinuity and protect atlas borders at each mip.
- Fuse pointwise passes if no other consumer needs the intermediate. Preserve blending, transfer, resolve and rounding boundaries. Never assume a target can be sampled while writing it. Fusing a neighborhood filter may repeat upstream work for every tap.
- For broad bloom or fog with a visual error budget, try half width and height. This quarters shaded pixels in that pass. Include downsampling, reconstruction and any depth-aware edge treatment. Inspect thin moving highlights, silhouettes and halos.

## Reduce fragment coverage

For a localized effect, bound its draw or scissor to the affected region including the filter footprint and motion. Verify untouched pixels retain the correct destination values. For opaque geometry, test front-to-back ordering with depth testing. Compare a depth prepass only when saved shading can repay geometry and depth traffic. Preserve transparent order, cutout coverage, depth writes and side effects. Adding discard can affect early rejection and derivatives. Check heavy overlap and sparse scenes separately.
