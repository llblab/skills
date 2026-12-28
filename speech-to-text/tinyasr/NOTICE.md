# Bundled speech recognition components

The collection's own code is MIT-licensed. The following third-party components are distributed under their own terms, not under MIT alone.

- [TinyASR](https://github.com/dkaraush/tinyasr/tree/39021c5372df3d311c9968583c60331e03ab097b), revision `39021c5372df3d311c9968583c60331e03ab097b`: upstream single-threaded SIMD `web/tinyasr.wasm` and the uncompressed `models/en-ru-uk.tzf.gz` and `models/tinylid.bin.gz` weights. [GPL-3.0-or-later](LICENSE), including model files as specified upstream. See the [model repository](https://huggingface.co/TelegramMessenger/TinyASR) and [YODAS v3](https://huggingface.co/datasets/espnet/yodas3) for training information and attribution.
- [Silero VAD](https://github.com/snakers4/silero-vad), uncompressed from the same TinyASR revision's `models/silero_vad.onnx.gz`. See [Silero MIT notice](SILERO-LICENSE).

The accompanying `tinyasr-source.tar.gz` contains the unmodified library source, headers, manifests, WASM wrapper, build script, license and README from that revision. To inspect or rebuild the engine, extract it into an empty directory and see the first SIMD build in `web/build.sh`. No compilation is required to use the skill. Keep the notices and corresponding source with redistributions.
