import { IsString, IsOptional } from 'class-validator'

export class UpdatePixelDto {
  @IsString()
  @IsOptional()
  pixel_id?: string

  @IsString()
  @IsOptional()
  access_token?: string
}
