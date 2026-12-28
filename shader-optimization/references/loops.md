# Loops and precision

## Remove iterations before tuning the loop body

**Ray bounds.** Intersect the ray with a conservative bound on the effect. March from the greater of entry and the near limit to the lesser of exit and the far limit. Skip empty intervals. Include animation, displacement and filter support. Handle parallel rays and cameras inside. Convert scene depth to the same ray parameter before clipping. For fixed-step integration, preserve the original sample phase and jitter. With first sample `t0` and positive step `h`, the first index at or beyond entry is `max(0, ceil((entry-t0)/h))`. Test rounding at exact boundaries. Skipping empty samples must also preserve any random sequence used later.

**Volume termination.** For front-to-back compositing with nonnegative opacity in [0,1], let T be remaining transmittance. If all remaining straight colors and the background are bounded in absolute value by M per channel, dropping the entire remainder costs at most `T*M` per channel. The weights telescope to at most T. This assumes emission is weighted by opacity. If retaining the background instead, bound the difference from it. Check alpha separately (error at most T when dropping the tail). Unbounded additive emission, HDR peaks outside the bound and later exposure can invalidate a fixed cutoff. When exact output is required, stop at zero transmittance only if later steps have no other effects.

**Distance fields.** For a unit ray outside a surface, advance by a conservative lower bound on distance. For a field with known positive Lipschitz bound L, `abs(field(p))/L` is safe in exact arithmetic for its zero set. Include domain warps and nonuniform scaling in L. A forced minimum step can jump over thin geometry. Check grazing rays, thin features and missed hits at the iteration cap. Keep approximations explicit.

**Fractal detail.** Estimate the pixel footprint in noise coordinates before divergent flow, e.g. `max(length(dFdx(q)), length(dFdy(q)))` for fragment coordinates mapped to q. Scale by octave frequency. Fade unresolved octaves, then stop once all remaining frequencies are unresolved and increasing. Include warp derivatives. This changes the signal. Preserve the expected mean of omitted nonzero-mean terms, check contrast normalization and watch motion through octave transitions. If each omitted term is bounded by `A*g^k` for k starting at zero and `0 <= g < 1`, the total absolute tail is at most `A/(1-g)`.

## Tune what remains

- Compare per-lane exits with a fixed trip count on both coherent and mixed workloads. A few long rays can keep a group busy. Avoid implicit texture derivatives in divergent loops. Use explicit gradients or a justified level when supported.
- For small fixed loops compare rolled and unrolled compiler output. If register spills appear, shorten temporary lifetimes, accumulate taps as consumed and try partial unrolling. Independent reads may hide latency at the cost of more live values. Check spills, occupancy and GPU time together.
- Specialize a costly feature fixed for many draws when it removes real work. Budget variants, pipeline switches and compilation stutter. A uniform branch may already suffice.

## Reduce precision locally

Trace ranges and required spacing through intermediates. For binary16 the spacing in [2048,4096) is 2, so a one-pixel increment can vanish. Even `256*256` exceeds its largest finite value. Precision qualifiers and actual arithmetic vary by target.

Keep large coordinates, phase accumulation, depth comparisons and long sums wide. Subtract a local origin or wrap a genuinely periodic phase in high precision before narrowing. Test bounded weights or colors first, accounting for conversions and HDR peaks. Compare long runtimes, large translations, adjacent texel centers, small gradients and near-threshold values. Verify that the compiler actually used narrower arithmetic before attributing a speedup to it.
