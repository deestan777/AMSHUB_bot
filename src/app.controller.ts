import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

@ApiTags('Health & Info')
@Controller()
export class AppController {
  
  @Get()
  @ApiOperation({ summary: 'Get API Status & Project Information' })
  @ApiResponse({ 
    status: 200, 
    description: 'API is running successfully',
    schema: {
      example: {
        status: 'success',
        message: 'NestJS + PostgreSQL API is running',
        timestamp: '2025-10-23T10:30:00.000Z',
        data: {
          project: 'My NestJS Project',
          version: '1.0.0',
          environment: process.env.NODE_ENV || 'development',
          database: {
            type: 'PostgreSQL',
            host: process.env.DB_HOST || 'localhost',
            port: process.env.DB_PORT || 5432,
            name: process.env.DB_NAME || 'amsdb'
          },
          endpoints: {
            health: '/health',
            users: '/users',
            docs: '/api'
          },
          uptime: '0 days, 0 hours',
          memoryUsage: '12.5 MB'
        }
      }
    }
  })
  getApiInfo() {
    return {
      status: 'success',
      message: 'NestJS + PostgreSQL API is running',
      timestamp: new Date().toISOString(),
      data: {
        project: 'My NestJS Project',
        version: '1.0.0',
        environment: process.env.NODE_ENV || 'development',
        database: {
          type: 'PostgreSQL',
          host: process.env.DB_HOST || 'localhost',
          port: process.env.DB_PORT || 5432,
          name: process.env.DB_NAME || 'mydb',
          status: 'connected'
        },
        endpoints: {
          health: 'GET /health',
          auth: {
            login: 'POST /auth/login',
            telegram: 'POST /auth/telegram (Telegram Login Widget)',
            register: 'POST /auth/register',
            profile: 'GET /auth/profile'
          },
          vueAdmin: {
            url: 'GET /admin/#/login (після npm run build:web)',
            dev: 'npm run dev:web → http://localhost:5173/admin/#/login'
          },
          users: {
            list: 'GET /users',
            create: 'POST /users',
            get: 'GET /users/:id',
            update: 'PATCH /users/:id',
            delete: 'DELETE /users/:id'
          },
          leads: {
            create: 'POST /leads (header x-api-key: LEADS_API_KEY)',
            list: 'GET /leads (JWT, role admin)',
            get: 'GET /leads/:id (JWT, role admin)'
          },
          fbCapi: {
            sendEvent: 'POST /api/fb/capi',
            reuseEvent: 'POST /api/fb/recapi',
            listPixels: 'GET /api/fb/pixels',
            createPixel: 'POST /api/fb/pixels',
            updatePixel: 'PUT /api/fb/pixels/:id',
            deletePixel: 'DELETE /api/fb/pixels/:id',
            getLogs: 'GET /api/fb/logs'
          },
          googleCapi: {
            streams: 'CRUD /api/google/streams',
            collect: 'POST /api/google/mp/collect (GA4 Measurement Protocol)',
            getLogs: 'GET /api/google/logs (JWT admin)',
          },
          telegram: {
            note: 'Long polling if TELEGRAM_BOT_TOKEN and TELEGRAM_ADMIN_IDS are set'
          },
          swagger: 'GET /api (OpenAPI docs)'
        },
        server: {
          port: process.env.PORT || 3000,
          nodeVersion: process.version,
          uptime: this.formatUptime(process.uptime()),
          memory: `${Math.round(process.memoryUsage().rss / 1024 / 1024)} MB`
        },
        security: {
          cors: 'enabled',
          helmet: 'enabled',
          rateLimit: 'enabled',
          validation: 'class-validator'
        }
      }
    };
  }

  @Get('health')
  @ApiOperation({ summary: 'Health Check' })
  @ApiResponse({ status: 200, description: 'Service is healthy' })
  healthCheck() {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      database: 'connected',
      services: {
        postgresql: 'running',
        nestjs: 'running'
      }
    };
  }

  private formatUptime(uptime: number): string {
    const days = Math.floor(uptime / 86400);
    const hours = Math.floor((uptime % 86400) / 3600);
    const minutes = Math.floor((uptime % 3600) / 60);
    return `${days}d ${hours}h ${minutes}m`;
  }
}
