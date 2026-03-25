import { IsString, IsNotEmpty, IsOptional, MaxLength, Matches } from "class-validator"

export class CreateGoogleStreamDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^G-[A-Z0-9]+$/i, { message: "measurement_id must look like G-XXXXXXXX" })
  measurement_id: string

  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  api_secret: string

  @IsString()
  @IsOptional()
  @MaxLength(255)
  label?: string
}
