// Registro mínimo (historia H2.2).
// `debug` solo escribe cuando NODE_ENV !== 'production' y DEBUG=true.
// En producción no se imprimen mensajes de depuración ni trazas internas completas.
import { isDebugEnabled, isProductionEnv } from './config.ts';

function stamp(): string {
  return new Date().toISOString();
}

function formatErrorForLog(error: unknown): string | unknown {
  if (!isProductionEnv()) {
    return error;
  }
  if (error instanceof Error) {
    return error.name;
  }
  return 'UnexpectedError';
}

export const logger = {
  info(message: string): void {
    console.log(`${stamp()} INFO  ${message}`);
  },
  error(message: string, error?: unknown): void {
    if (error === undefined) {
      console.error(`${stamp()} ERROR ${message}`);
      return;
    }
    console.error(`${stamp()} ERROR ${message}`, formatErrorForLog(error));
  },
  debug(message: string): void {
    if (isDebugEnabled()) {
      console.log(`${stamp()} DEBUG ${message}`);
    }
  },
};
