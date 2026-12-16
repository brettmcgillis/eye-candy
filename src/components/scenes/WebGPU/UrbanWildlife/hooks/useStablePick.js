import { useRef } from 'react';

export default function useStablePick(source, keys) {
  const ref = useRef(null);
  const prev = ref.current;
  if (!prev || keys.some((k) => prev[k] !== source[k])) {
    ref.current = Object.fromEntries(keys.map((k) => [k, source[k]]));
  }
  return ref.current;
}
