import { IsString, IsOptional, IsObject } from "class-validator"

export class CreateLeadDto {
  @IsOptional()
  @IsString()
  fullName?: string

  @IsOptional()
  @IsString()
  email?: string

  @IsOptional()
  @IsString()
  phone?: string

  @IsOptional()
  @IsString()
  ipAddress?: string

  @IsOptional()
  @IsString()
  domain?: string

  @IsOptional()
  @IsObject()
  additionalData?: Record<string, any>
}
