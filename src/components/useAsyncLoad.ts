import { useCallback, useEffect, useRef, useState } from 'react';

export function useAsyncLoad<T>(loader: () => Promise<T>, dependencies: unknown[] = []) {
  const latestLoader = useRef(loader);
  latestLoader.current = loader;
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    latestLoader.current().then((result) => { if (active) setData(result); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Unable to load preview data.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision, ...dependencies]);

  const reload = useCallback(() => setRevision((current) => current + 1), []);
  return { data, loading, error, reload, setData };
}
