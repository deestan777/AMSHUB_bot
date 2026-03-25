import {
  IsOptional,
  IsString,
  MaxLength,
  Min,
  Max,
  IsInt,
  IsIn,
  Matches,
} from "class-validator"
import { Type } from "class-transformer"
import { ApiPropertyOptional } from "@nestjs/swagger"

/** Фільтр лідів по джерелу трафіку (utm та суміжні поля в additionalData) */
/** nosource — ліди, що не потрапляють під евристики FB та Google */
export const LEAD_TRAFFIC_FILTERS = ["facebook", "google", "nosource"] as const
export type LeadTrafficFilter = (typeof LEAD_TRAFFIC_FILTERS)[number]

export class LeadListQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number

  @ApiPropertyOptional({ default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number

  @ApiPropertyOptional({ description: "Пошук (admin): email, ім’я, телефон" })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  q?: string

  @ApiPropertyOptional({
    description: "Фільтр трафіку: facebook | google | nosource",
    enum: LEAD_TRAFFIC_FILTERS,
  })
  @IsOptional()
  @IsIn([...LEAD_TRAFFIC_FILTERS])
  traffic?: LeadTrafficFilter

  @ApiPropertyOptional({
    description:
      "Фільтр по домену ленду (підрядок, без регістру; символи % _ екрануються)",
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  domain?: string

  @ApiPropertyOptional({
    description: "Дата створення від (UTC, YYYY-MM-DD включно)",
    example: "2025-01-01",
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateFrom?: string

  @ApiPropertyOptional({
    description: "Дата створення до (UTC, YYYY-MM-DD включно)",
    example: "2025-01-31",
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateTo?: string

  @ApiPropertyOptional({
    description:
      "Гео з поля geo / country у additionalData: ISO2 через кому (UA,PL)",
    example: "UA,DE",
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  geo?: string

  @ApiPropertyOptional({
    description:
      "Країна за мовою (lang / landingLang → LANG_TO_ISO2): ISO2 через кому",
    example: "UA,US",
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  langCountry?: string

  @ApiPropertyOptional({
    description:
      "Країна за префіксом номера телефону (як у веб-прапорці): ISO2 через кому",
    example: "PL,UA",
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  phoneCountry?: string
}
