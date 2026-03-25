import { IsEmail, IsString, IsOptional, MinLength, IsEnum, Matches, MaxLength, ValidateIf, IsUrl, IsInt, Min, Max, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '../entities/user.entity';

export class CreateUserDto {
  @ApiProperty({ example: 'john_doe', description: 'Username' })
  @IsString()
  username: string;

  @ApiProperty({ example: 'john@example.com', description: 'User email' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'password123', description: 'User password', minLength: 6 })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiProperty({ example: 'John Doe', description: 'User full name', required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ enum: UserRole, default: UserRole.BUYER })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({ description: 'Telegram user id (лише цифри)' })
  @IsOptional()
  @ValidateIf((_, v) => v !== undefined && v !== null && String(v).trim() !== '')
  @IsString()
  @MaxLength(32)
  @Matches(/^\d+$/, { message: 'telegramId must be numeric string' })
  telegramId?: string;

  @ApiPropertyOptional({ description: 'Webhook URL на новий лід (buyer)' })
  @IsOptional()
  @IsUrl({ require_tld: false }, { message: 'leadWebhookUrl must be a valid URL' })
  @MaxLength(1024)
  leadWebhookUrl?: string;

  @ApiPropertyOptional({ description: 'Макс. лідів за календарний місяць (buyer), null = без ліміту' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999999)
  monthlyLeadQuota?: number | null;

  @ApiPropertyOptional({ description: 'Доступ до Facebook (buyer), за замовчуванням true' })
  @IsOptional()
  @IsBoolean()
  buyerFbEnabled?: boolean;

  @ApiPropertyOptional({ description: 'Доступ до Google/GA4 (buyer), за замовчуванням true' })
  @IsOptional()
  @IsBoolean()
  buyerGoogleEnabled?: boolean;

  @ApiPropertyOptional({
    description: 'Сегмент лідів без прив’язаного FB/Google (buyer), за замовчуванням true',
  })
  @IsOptional()
  @IsBoolean()
  buyerNoSourceEnabled?: boolean;
}
