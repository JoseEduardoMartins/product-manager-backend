import { ValueTransformer } from 'typeorm';

/** mysql2 devolve DECIMAL como string: converte para number na leitura. */
export const decimalTransformer: ValueTransformer = {
  to: (value?: number) => value,
  from: (value?: string | null) => (value == null ? value : Number(value)),
};

/** Soma em centavos para não acumular erro de ponto flutuante. */
export const toCents = (value: number): number => Math.round(value * 100);
export const fromCents = (cents: number): number => cents / 100;
