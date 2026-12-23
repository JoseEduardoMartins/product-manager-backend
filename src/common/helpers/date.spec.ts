import { formatDate } from './date';

describe('formatDate', () => {
  it('mantém a data de uma string ISO sem deslocar pelo fuso', () => {
    expect(formatDate('2000-01-01')).toBe('2000-01-01');
    expect(formatDate('2000-01-01T00:00:00.000Z')).toBe('2000-01-01');
  });

  it('aceita Date', () => {
    expect(formatDate(new Date(Date.UTC(1990, 5, 15)))).toBe('1990-06-15');
  });

  it('vazio continua vazio', () => {
    expect(formatDate(undefined)).toBeUndefined();
  });
});
