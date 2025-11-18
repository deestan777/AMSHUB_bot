import { Controller, Post, Get, Param, Req, Headers } from "@nestjs/common"
import { LeadsService } from "./leads.service"
import { CreateLeadDto } from "./dto/create-lead.dto"
import { Request } from "express"

@Controller("leads")
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Post()
  async create(@Req() request: Request, @Headers("x-api-key") apiKey: string) {
    // беремо тіло запиту вручну
    const createLeadDto: CreateLeadDto = request.body

    const clientIp =
      (request.headers["x-forwarded-for"] as string)?.split(",")[0] ||
      (request.headers["x-real-ip"] as string) ||
      request.socket.remoteAddress ||
      ""

    return await this.leadsService.create(createLeadDto, apiKey, clientIp)
  }

  @Get()
  async findAll() {
    return await this.leadsService.findAll()
  }

  @Get(":id")
  async findOne(@Param("id") id: string) {
    return await this.leadsService.findOne(+id)
  }
}

