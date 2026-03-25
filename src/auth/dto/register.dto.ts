import { IsEmail, IsString, MinLength, IsEnum, IsOptional } from "class-validator"
import { ApiProperty } from "@nestjs/swagger"
import { UserRole } from "../../users/entities/user.entity"

export class RegisterDto {
  @ApiProperty({ example: "John Doe" })
  @IsString()
  name: string

  @ApiProperty({ example: "user@example.com" })
  @IsEmail()
  email: string

  @ApiProperty({ example: "password123", minLength: 6 })
  @IsString()
  @MinLength(6)
  password: string

  @ApiProperty({ example: "buyer", enum: UserRole, required: false })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole
}
