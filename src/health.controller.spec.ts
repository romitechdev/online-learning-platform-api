import { HealthController } from './health.controller';

describe('HealthController', () => {
  const controller = new HealthController();

  it('reports ok with service name, timestamp, and uptime', () => {
    const result = controller.check();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('scholarnest-api');
    expect(Number.isNaN(Date.parse(result.timestamp))).toBe(false);
    expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });
});
