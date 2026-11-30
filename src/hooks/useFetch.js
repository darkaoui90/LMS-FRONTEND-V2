import { useEffect, useState } from "react";
import { api } from "../services/api";

// The cleanup stops an old request from changing a new page.
export function useFetch(path, token, refresh = 0) {
  const [result, setResult] = useState({
    key: "",
    refresh: -1,
    data: null,
    error: "",
  });
  const key = JSON.stringify([path, token]);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api(path, { token, signal: controller.signal })
      .then((data) => setResult({ key, refresh, data, error: "" }))
      .catch((problem) => {
        if (problem.name !== "AbortError")
          setResult({ key, refresh, data: null, error: problem.message });
      });
    return () => controller.abort();
  }, [path, token, refresh, key]);

  if (!path) return { data: null, loading: false, error: "" };
  const samePage = result.key === key;
  return {
    data: samePage ? result.data : null,
    loading: !samePage || result.refresh !== refresh,
    error: samePage && result.refresh === refresh ? result.error : "",
  };
}
