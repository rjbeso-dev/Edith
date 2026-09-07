// onnxruntime-web 1.21's package.json "exports" map has no "types" condition
// on any subpath, so TypeScript (moduleResolution: "bundler") can't find the
// declarations it ships at its package root even though they exist and the
// runtime resolution works fine. Re-declaring the same mapping the package's
// own types.d.ts uses gets it included in this program.
declare module 'onnxruntime-web' {
  export * from 'onnxruntime-common'
}

declare module 'onnxruntime-web/wasm' {
  export * from 'onnxruntime-web'
}
