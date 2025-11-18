import { Injectable, UnauthorizedException } from "@nestjs/common"
import { InjectRepository } from "@nestjs/typeorm"
import { Repository } from "typeorm"
import { ConfigService } from "@nestjs/config"
import { Lead } from "./entities/lead.entity"
import { CreateLeadDto } from "./dto/create-lead.dto"

@Injectable()
export class LeadsService {
  private readonly HARDCODED_PASSWORD = "L3@ds_S3cur3_K3y_2024!mX9pQ"

  constructor(
    @InjectRepository(Lead)
    private readonly leadsRepository: Repository<Lead>,
    private readonly configService: ConfigService,
  ) {}

  async create(createLeadDto: CreateLeadDto, apiKey: string, clientIp: string): Promise<Lead> {
    if (!apiKey || apiKey !== this.HARDCODED_PASSWORD) {
      throw new UnauthorizedException("Invalid API key")
    }

    if (!createLeadDto.ipAddress) {
      createLeadDto.ipAddress = clientIp
    }

    const lead = this.leadsRepository.create(createLeadDto)
    return await this.leadsRepository.save(lead)
  }

  async findAll(): Promise<Lead[]> {
    return await this.leadsRepository.find({
      order: { createdAt: "DESC" },
    })
  }

  async findOne(id: number): Promise<Lead> {
    return await this.leadsRepository.findOne({
      where: { id },
    })
  }
}
