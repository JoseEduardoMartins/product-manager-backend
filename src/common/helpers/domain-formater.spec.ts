import { domainFormatter } from './domain-formater';

describe('domainFormatter', () => {
  it('sem Origin não quebra (antes: TypeError)', () => {
    expect(domainFormatter(undefined)).toBeUndefined();
  });

  it('localhost e IP não fixam domínio', () => {
    expect(domainFormatter('http://localhost:3001')).toBeUndefined();
    expect(domainFormatter('http://127.0.0.1:3001')).toBeUndefined();
  });

  it('subdomínio vira domínio pai', () => {
    expect(domainFormatter('https://app.exemplo.com.br')).toBe(
      '.exemplo.com.br',
    );
    expect(domainFormatter('https://exemplo.com')).toBe('exemplo.com');
  });
});
