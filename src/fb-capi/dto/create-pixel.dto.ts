import { IsString, IsNotEmpty } from 'class-validator'

export class CreatePixelDto {
  @IsString()
  @IsNotEmpty()
  pixel_id: string

  @IsString()
  @IsNotEmpty()
  access_token: string
}
