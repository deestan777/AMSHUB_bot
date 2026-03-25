import { IsOptional, IsString } from "class-validator"
import { Transform } from "class-transformer"

/** Поля з Telegram Login Widget (JSON: id/auth_date часто числа) */
export class TelegramAuthDto {
  @Transform(({ value }) => (value != null ? String(value) : value))
  @IsString()
  id: string

  @IsOptional()
  @Transform(({ value }) => (value != null ? String(value) : value))
  @IsString()
  first_name?: string

  @IsOptional()
  @Transform(({ value }) => (value != null ? String(value) : value))
  @IsString()
  last_name?: string

  @IsOptional()
  @Transform(({ value }) => (value != null ? String(value) : value))
  @IsString()
  username?: string

  @IsOptional()
  @Transform(({ value }) => (value != null ? String(value) : value))
  @IsString()
  photo_url?: string

  @Transform(({ value }) => (value != null ? String(value) : value))
  @IsString()
  auth_date: string

  @IsString()
  hash: string
}
