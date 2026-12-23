/**
 * Normaliza para 'YYYY-MM-DD' sem passar pelo fuso do servidor.
 * Antes usava getters locais: '2000-01-01' (meia-noite UTC) virava 1999-12-31 em UTC-3.
 */
export const formatDate = (date: Date | string) => {
  if (!date) return;

  if (typeof date === 'string') {
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(date);
    if (match) return match[1];
  }

  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return date as string;

  return parsed.toISOString().slice(0, 10);
};
