import { useEffect } from 'react';

export default function useResource(resource) {
  useEffect(() => () => resource?.dispose(), [resource]);
}
