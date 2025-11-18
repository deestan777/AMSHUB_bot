import { Controller, Post, Req, Res, Body, Get } from '@nestjs/common';
import { CapiService } from './capi.service';
import { Request, Response } from 'express';


@Controller('capi')
export class CapiController {
  constructor(private readonly capiService: CapiService) {}

  @Post()
  async handleCapi(@Req() req: Request, @Res() res: Response, @Body() body: any) {
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ ok: false, error: 'invalid_json' });
    }

    const ip =
      req.headers['x-forwarded-for']?.toString().split(',')[0] ||
      req.socket.remoteAddress ||
      null;
    const ua = req.headers['user-agent'] || null;

    const saved = await this.capiService.processCapi(body, ip, ua);
    return res.json({ ok: true, saved });
  }

  @Get()
  async getAll() {
    return this.capiService.findAll();
  }
}

