// Configuración por entorno (Unidad 1 · historia H2.2).
// Equivale a la "compilación condicional" de C: el mismo código se comporta
// distinto según las variables de entorno, sin cambiar una línea.

export type Config = {
  port: number;
  databaseUrl: string;
  debug: boolean;
  isProduction: boolean;
};

/** Verdadero únicamente cuando la aplicación corre en modo producción. */
export function isProductionEnv(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV === 'production';
}

/**
 * El modo DEBUG solo puede activarse fuera de producción (NODE_ENV !== 'production').
 * Aunque DEBUG=true esté definido por error en producción, se fuerza a false.
 */
export function isDebugEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return !isProductionEnv(env) && env.DEBUG === 'true';
}

function required(name: string, env: NodeJS.ProcessEnv): string {
  const value = env[name];
  if (!value) {
    throw new Error(`Falta la variable de entorno ${name}. Copia .env.example a .env y revisa sus valores.`);
  }
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const isProduction = isProductionEnv(env);
  const rawPort = Number(env.PORT ?? 3000);
  if (!Number.isInteger(rawPort) || rawPort <= 0 || rawPort > 65_535) {
    throw new Error(`PORT inválido: ${String(env.PORT)}`);
  }

  return {
    port: rawPort,
    databaseUrl: required('DATABASE_URL', env),
    debug: isDebugEnabled(env),
    isProduction,
  };
}
