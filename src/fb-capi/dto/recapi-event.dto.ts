import { IsString, IsOptional, IsNumber } from 'class-validator'

export class RecapiEventDto {
  @IsString()
  clid: string

  @IsString()
  ev: string

  @IsOptional()
  @IsNumber()
  val?: number

  @IsOptional()
  @IsString()
  cur?: string

  @IsOptional()
  @IsString()
  evid?: string

  @IsOptional()
  @IsString()
  fn?: string

  @IsOptional()
  @IsString()
  ln?: string

  @IsOptional()
  @IsString()
  em?: string

  @IsOptional()
  @IsString()
  ph?: string
}
