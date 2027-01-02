import { HealthController } from './health.controller';

describe('HealthController', () => {
  const controller = new HealthController();

  it('reports ok with service name, timestamp, and uptime', () => {
    const result = controller.check();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('scholarnest-api');
    expect(Number.isNaN(Date.parse(result.timestamp))).toBe(false);
    expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expect(typeof result.environment).toBe('string');
    expect(result.environment.length).toBeGreaterThan(0);
    expect(result.nodeVersion).toBe(process.version);
    expect(result.nodeVersion).toMatch(/^v\d+\.\d+\.\d+$/);
  });

  it('reports NODE_ENV as environment when set', () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      expect(controller.check().environment).toBe('production');
    } finally {
      if (previous === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previous;
    }
  });
});
