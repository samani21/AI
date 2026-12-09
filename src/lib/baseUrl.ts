// Murni: merapikan alamat dasar uji (mis. "localhost:3000" menjadi "http://localhost:3000").
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

/** Alamat rapi tanpa garis miring di ujung, atau null bila bukan alamat http atau https yang valid. */
export function cleanBaseUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text || text.length > 300) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `http://${text}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const path = url.pathname.replace(/\/+$/, '');
  return `${url.origin}${path}`;
}

/** True bila alamat (hasil cleanBaseUrl) menunjuk ke localhost atau 127.0.0.1. */
export function isLocalBaseUrl(clean: string): boolean {
  try {
    return LOCAL_HOSTS.has(new URL(clean).hostname);
  } catch {
    return false;
  }
}
