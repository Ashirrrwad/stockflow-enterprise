import { useEffect, useState } from 'react';
import { mockStore } from '../services/mock/mockStore';

export function useStoreVersion(): number {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    return mockStore.subscribe(() => {
      setVersion((v) => v + 1);
    });
  }, []);

  return version;
}
