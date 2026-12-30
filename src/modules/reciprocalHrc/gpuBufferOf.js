// three creates a storage attribute's GPUBuffer the first time a compute or
// render binds it, and never again unless the array is resized. Null until then.
export default function gpuBufferOf(renderer, attribute) {
  return renderer.backend.get(attribute)?.buffer ?? null;
}
