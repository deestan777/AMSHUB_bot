import { ApiPropertyOptional } from "@nestjs/swagger"
import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  Matches,
} from "class-validator"

export class UpdateMeDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  @MaxLength(320)
  email?: string

  @ApiPropertyOptional({ minLength: 6 })
  @IsOptional()
  @IsString()
  @MinLength(6)
  @MaxLength(200)
  password?: string

  @ApiPropertyOptional({ description: "Лише цифри, без зміни логіну Telegram-віджета" })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  @Matches(/^\d*$/, { message: "telegramId лише цифри або порожньо" })
  telegramId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  @Matches(/^[a-zA-Z0-9_]*$/, { message: "telegramUsername: латиниця, цифри, _" })
  telegramUsername?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  profileFirstName?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  profileLastName?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  bio?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  contactPhone?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  trafficSources?: string

  /** Для buyer: власний x-api-key POST /leads (порожній рядок = не змінювати) */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  leadsApiKey?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  leadWebhookUrl?: string
}
