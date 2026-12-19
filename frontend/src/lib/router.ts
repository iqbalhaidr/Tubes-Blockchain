import { useEffect, useState } from "react";

/** Router hash sederhana: #/royalti, #/tx/0xabc... */
export function useHashPath() {
  const read = () => window.location.hash.replace(/^#/, "") || "/";
  const [path, setPath] = useState(read);
  useEffect(() => {
    const onChange = () => setPath(read());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return path;
}

export function href(path: string) {
  return `#${path}`;
}
