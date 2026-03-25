import { Type } from "class-transformer"
import {
  IsEmail,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
  Equals,
  ValidateIf,
} from "class-validator"

/** Поля профілю з connector.js (після validation.js) */
export class LandingProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  firstName?: string

  @IsOptional()
  @IsString()
  @MaxLength(120)
  lastName?: string

  @IsOptional()
  @IsString()
  @MaxLength(320)
  email?: string

  @IsOptional()
  @IsString()
  @MaxLength(64)
  phone?: string

  @IsOptional()
  @IsString()
  password?: string
}

/**
 * Тіло POST /leads: плоскі поля або формат як у connector.js (profile + affc, subs, utm…).
 */
export class CreateLandingLeadDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => LandingProfileDto)
  profile?: LandingProfileDto

  @IsOptional()
  @IsString()
  @MaxLength(120)
  firstName?: string

  @IsOptional()
  @IsString()
  @MaxLength(120)
  lastName?: string

  @IsOptional()
  @IsString()
  @MaxLength(320)
  email?: string

  @IsOptional()
  @IsString()
  @MaxLength(64)
  phone?: string

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  landingURL?: string

  @IsOptional()
  @IsString()
  @MaxLength(128)
  affc?: string

  @IsOptional()
  @IsString()
  @MaxLength(128)
  vtc?: string

  @IsOptional()
  @IsString()
  @MaxLength(256)
  subId?: string

  /**
   * Зовнішній id кліку (Keitaro/Binom тощо): той самий макрос, що й у постбеці.
   * Якщо не передати — для зіставлення постбеків використовуються subId / subId_a.
   */
  @IsOptional()
  @IsString()
  @MaxLength(512)
  clickId?: string

  @IsOptional()
  @IsString()
  @MaxLength(128)
  funnel?: string

  @IsOptional()
  @IsString()
  @MaxLength(32)
  lang?: string

  @IsOptional()
  @IsString()
  @MaxLength(32)
  landingLang?: string

  @IsOptional()
  @IsString()
  @MaxLength(64)
  geo?: string

  @IsOptional()
  @IsString()
  @MaxLength(64)
  ip?: string

  @IsOptional()
  @IsString()
  subId_a?: string

  @IsOptional()
  @IsString()
  subId_b?: string

  @IsOptional()
  @IsString()
  subId_c?: string

  @IsOptional()
  @IsString()
  subId_d?: string

  @IsOptional()
  @IsString()
  subId_e?: string

  @IsOptional()
  @IsString()
  subId_f?: string

  @IsOptional()
  @IsString()
  @MaxLength(128)
  utmId?: string

  @IsOptional()
  @IsString()
  @MaxLength(256)
  utmSource?: string

  @IsOptional()
  @IsString()
  @MaxLength(256)
  utmCampaign?: string

  @IsOptional()
  @IsString()
  @MaxLength(256)
  utmMedium?: string

  @IsOptional()
  @IsObject()
  extra?: Record<string, unknown>

  /** Старий плоский формат AMS */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  fullName?: string

  @IsOptional()
  @IsString()
  @MaxLength(512)
  domain?: string

  @IsOptional()
  @IsObject()
  additionalData?: Record<string, unknown>

  /** Honeypot: має бути порожнім або відсутнім */
  @IsOptional()
  @ValidateIf((_, v) => v !== undefined)
  @Equals("")
  hp?: string
}
