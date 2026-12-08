// Pruebas unitarias de configuración por entorno y modo DEBUG (historia H2.2).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isDebugEnabled, isProductionEnv, loadConfig } from '../../src/shared/config.ts';
import { logger } from '../../src/shared/logger.ts';

const originalNodeEnv = process.env.NODE_ENV;
const originalDebug = process.env.DEBUG;

afterEach(() => {
  if (originalNodeEnv === undefined) {
    delete process.env.NODE_ENV;
  } else {
    process.env.NODE_ENV = originalNodeEnv;
  }
  if (originalDebug === undefined) {
    delete process.env.DEBUG;
  } else {
    process.env.DEBUG = originalDebug;
  }
  vi.restoreAllMocks();
});

describe('Config & DEBUG mode (H2.2)', () => {
  it('enables DEBUG only when NODE_ENV is not production and DEBUG=true', () => {
    const devConfig = loadConfig({
      DATABASE_URL: 'postgres://app:app@localhost:5433/app',
      NODE_ENV: 'development',
      DEBUG: 'true',
      PORT: '3000',
    });
    expect(devConfig.isProduction).toBe(false);
    expect(devConfig.debug).toBe(true);
    expect(devConfig.port).toBe(3000);

    const devNoDebug = loadConfig({
      DATABASE_URL: 'postgres://app:app@localhost:5433/app',
      NODE_ENV: 'development',
      DEBUG: 'false',
    });
    expect(devNoDebug.debug).toBe(false);
  });

  it('forces DEBUG to false in production even when DEBUG=true', () => {
    const prodConfig = loadConfig({
      DATABASE_URL: 'postgres://app:app@localhost:5433/app',
      NODE_ENV: 'production',
      DEBUG: 'true',
    });
    expect(prodConfig.isProduction).toBe(true);
    expect(prodConfig.debug).toBe(false);
    expect(isProductionEnv({ NODE_ENV: 'production' })).toBe(true);
    expect(isDebugEnabled({ NODE_ENV: 'production', DEBUG: 'true' })).toBe(false);
  });

  it('validates PORT and required DATABASE_URL', () => {
    expect(() =>
      loadConfig({
        DATABASE_URL: 'postgres://app:app@localhost:5433/app',
        PORT: 'not-a-port',
      }),
    ).toThrow(/PORT inválido/);

    expect(() => loadConfig({ PORT: '3000' })).toThrow(/DATABASE_URL/);
  });

  it('suppresses logger.debug in production and logs it in development', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    process.env.NODE_ENV = 'production';
    process.env.DEBUG = 'true';
    logger.debug('secret production debug message');
    expect(logSpy).not.toHaveBeenCalled();

    process.env.NODE_ENV = 'development';
    process.env.DEBUG = 'true';
    logger.debug('visible development debug message');
    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(String(logSpy.mock.calls[0]?.[0])).toContain('DEBUG visible development debug message');
  });

  it('sanitizes logger.error details in production', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const sensitive = new Error('postgres://secret-user:secret-pass@db/app');

    process.env.NODE_ENV = 'production';
    logger.error('Fallo interno', sensitive);
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(errSpy.mock.calls[0]?.[1]).toBe('Error');

    errSpy.mockClear();
    process.env.NODE_ENV = 'development';
    logger.error('Fallo interno', sensitive);
    expect(errSpy.mock.calls[0]?.[1]).toBe(sensitive);
  });
});
