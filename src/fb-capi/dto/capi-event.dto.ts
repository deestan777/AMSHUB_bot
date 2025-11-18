import { IsString, IsNotEmpty, IsOptional, IsObject } from 'class-validator'

export class CapiEventDto {
  @IsString()
  @IsNotEmpty()
  pixel_id: string

  @IsString()
  @IsOptional()
  click_id?: string

  @IsString()
  @IsNotEmpty()
  event_name: string

  @IsString()
  @IsOptional()
  source_url?: string

  @IsObject()
  @IsOptional()
  user_data?: any

  @IsObject()
  @IsOptional()
  custom_data?: any

  @IsString()
  @IsOptional()
  event_id?: string

  @IsOptional()
  event_time?: number
}
