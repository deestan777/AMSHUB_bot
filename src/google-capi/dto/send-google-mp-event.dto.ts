import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsObject,
  Matches,
  MaxLength,
} from "class-validator"

export class SendGoogleMpEventDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^G-[A-Z0-9]+$/i)
  measurement_id: string

  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  client_id: string

  @IsString()
  @IsOptional()
  @MaxLength(256)
  user_id?: string

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  event_name: string

  @IsObject()
  @IsOptional()
  params?: Record<string, unknown>
}
