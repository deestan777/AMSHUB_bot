import { PartialType, OmitType } from '@nestjs/swagger';
import { CreateUserDto } from './create-user.dto';
import {
  IsOptional,
  IsString,
  MinLength,
  MaxLength,
  Matches,
  ValidateIf,
  IsUrl,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateUserDto extends PartialType(
  OmitType(CreateUserDto, ['password'] as const),
) {
  @ApiPropertyOptional({ minLength: 6, description: 'Новий пароль (лише якщо змінюєте)' })
  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @ApiPropertyOptional({
    description:
      'Персональний x-api-key для POST /leads (лише buyer). Порожній рядок або null — скинути ключ.',
    maxLength: 80,
  })
  @IsOptional()
  @ValidateIf(
    (_, v) => v !== undefined && v !== null && String(v).trim() !== '',
  )
  @IsString()
  @MinLength(12)
  @MaxLength(80)
  @Matches(/^[a-zA-Z0-9_-]+$/, {
    message: 'leadsApiKey: лише латиниця, цифри, _ та -',
  })
  leadsApiKey?: string | null;

  @ApiPropertyOptional({ description: 'Webhook на новий лід; порожньо/null — скинути' })
  @IsOptional()
  @ValidateIf((_, v) => v !== undefined && v !== null && String(v).trim() !== '')
  @IsUrl({ require_tld: false })
  @MaxLength(1024)
  leadWebhookUrl?: string | null;

  @ApiPropertyOptional({ description: 'Квота лідів на місяць; null — без ліміту' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999999)
  monthlyLeadQuota?: number | null;
}
