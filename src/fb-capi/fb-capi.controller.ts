import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Req,
} from '@nestjs/common'
import { FbCapiService } from './fb-capi.service'
import { CreatePixelDto } from './dto/create-pixel.dto'
import { UpdatePixelDto } from './dto/update-pixel.dto'
import { CapiEventDto } from './dto/capi-event.dto'
import { RecapiEventDto } from './dto/recapi-event.dto'
import { Request } from 'express'

@Controller('api/fb')
export class FbCapiController {
  constructor(private readonly fbCapiService: FbCapiService) {}

  // Pixel Management Endpoints
  @Post('pixels')
  async createPixel(@Body() createPixelDto: CreatePixelDto) {
    return await this.fbCapiService.createPixel(createPixelDto)
  }

  @Get('pixels')
  async getAllPixels() {
    return await this.fbCapiService.findAllPixels()
  }

  @Get('pixels/:id')
  async getPixel(@Param('id') id: string) {
    return await this.fbCapiService.findOnePixel(+id)
  }

  @Put('pixels/:id')
  async updatePixel(
    @Param('id') id: string,
    @Body() updatePixelDto: UpdatePixelDto,
  ) {
    return await this.fbCapiService.updatePixel(+id, updatePixelDto)
  }

  @Delete('pixels/:id')
  async deletePixel(@Param('id') id: string) {
    await this.fbCapiService.deletePixel(+id)
    return { success: true }
  }

  // CAPI Event Endpoints
  @Post('capi')
  async sendCapiEvent(
    @Body() capiEventDto: CapiEventDto,
    @Req() request: Request,
  ) {
    const clientIp =
      (request.headers['x-forwarded-for'] as string)?.split(',')[0] ||
      request.socket.remoteAddress ||
      ''
    const userAgent = request.headers['user-agent'] || ''

    return await this.fbCapiService.processCapiEvent(
      capiEventDto,
      clientIp,
      userAgent,
    )
  }

  @Post('recapi')
  async reuseCapiEvent(
    @Body() body: RecapiEventDto,
  ) {
    const updates: any = {}
    
    if (body.val !== undefined && body.cur) {
      updates.value = body.val
      updates.currency = body.cur
    }
    
    if (body.evid) {
      updates.event_id = body.evid
    }
    
    // User data updates
    const userData: any = {}
    if (body.fn) userData.fn = body.fn
    if (body.ln) userData.ln = body.ln
    if (body.em) userData.em = body.em
    if (body.ph) userData.ph = body.ph
    
    if (Object.keys(userData).length > 0) {
      updates.user_data = userData
    }

    return await this.fbCapiService.reuseCapiEvent(
      body.clid,
      body.ev,
      updates,
    )
  }

  // Logs Retrieval
  @Get('logs')
  async getLogs(
    @Query('pixel_id') pixel_id?: string,
    @Query('event_name') event_name?: string,
    @Query('click_id') click_id?: string,
    @Query('limit') limit?: string,
  ) {
    return await this.fbCapiService.findAllLogs({
      pixel_id,
      event_name,
      click_id,
      limit: limit ? +limit : 100,
    })
  }

  @Post('logs/archive')
  async archiveLogs(
    @Body() body: { days?: number; force?: boolean },
  ) {
    return await this.fbCapiService.archiveOldLogs(
      body.days || 30,
      body.force || false,
    )
  }

  @Delete('logs/old')
  async removeOldLogs(
    @Query('days') days?: string,
  ) {
    return await this.fbCapiService.removeOldLogs(days ? +days : 7)
  }
}
