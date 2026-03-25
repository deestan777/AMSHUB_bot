import { IsString, IsOptional, MaxLength, Matches } from "class-validator"

export class UpdateGoogleStreamDto {
  @IsString()
  @IsOptional()
  @Matches(/^G-[A-Z0-9]+$/i, { message: "measurement_id must look like G-XXXXXXXX" })
  measurement_id?: string

  @IsString()
  @IsOptional()
  @MaxLength(512)
  api_secret?: string

  @IsString()
  @IsOptional()
  @MaxLength(255)
  label?: string
}
