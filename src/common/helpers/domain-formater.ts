/**
 * Domínio do cookie a partir do Origin da requisição.
 * Sem Origin (ex.: curl/Swagger no mesmo host) ou em localhost → undefined,
 * e o navegador usa o host da própria API.
 */
export function domainFormatter(origin?: string): string | undefined {
  if (!origin) return undefined;

  let hostname: string;
  try {
    hostname = new URL(origin).hostname;
  } catch {
    return undefined;
  }

  if (hostname === 'localhost' || /^[\d.]+$/.test(hostname)) return undefined;

  const parts = hostname.split('.');
  if (parts.length <= 2) return hostname;

  return '.' + parts.slice(1).join('.');
}
