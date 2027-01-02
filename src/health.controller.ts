import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'scholarnest-api',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      // Lets a deploy check confirm which environment answered,
      // without exposing any secret configuration.
      environment: process.env.NODE_ENV ?? 'development',
      // Helps confirm a deploy actually picked up the expected
      // runtime (e.g. after a Node upgrade), no config exposed.
      nodeVersion: process.version,
    };
  }
}
