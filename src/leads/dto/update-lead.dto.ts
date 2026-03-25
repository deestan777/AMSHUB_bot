import { IsEnum, IsOptional, IsString, MaxLength } from "class-validator"
import { ApiPropertyOptional } from "@nestjs/swagger"
import { LeadStatus } from "../entities/lead.entity"

export class UpdateLeadDto {
  @ApiPropertyOptional({ enum: LeadStatus })
  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus

  @ApiPropertyOptional({ maxLength: 8000 })
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  notes?: string | null
}
