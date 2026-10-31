import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateAddressDto {
  @ApiPropertyOptional({ example: 'Casa' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  apelido?: string;

  @ApiProperty({ example: 'Rua das Flores' })
  @IsString()
  @MinLength(2)
  rua!: string;

  @ApiProperty({ example: '120' })
  @IsString()
  @MaxLength(20)
  numero!: string;

  @ApiPropertyOptional({ example: 'Apto 42' })
  @IsOptional()
  @IsString()
  complemento?: string;

  @ApiProperty({ example: 'Centro' })
  @IsString()
  bairro!: string;

  @ApiProperty({ example: 'São Paulo' })
  @IsString()
  cidade!: string;

  @ApiProperty({ example: 'SP' })
  @Matches(/^[A-Z]{2}$/)
  uf!: string;

  @ApiProperty({ example: '01001000' })
  @Matches(/^\d{8}$/, { message: 'cep deve conter 8 dígitos' })
  cep!: string;

  @ApiPropertyOptional({ example: -23.5505 })
  @IsOptional()
  @IsLatitude()
  lat?: number;

  @ApiPropertyOptional({ example: -46.6333 })
  @IsOptional()
  @IsLongitude()
  lon?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  principal?: boolean;
}

export class UpdateAddressDto extends PartialType(CreateAddressDto) {}

export class UpdateProfileDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nome?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^\d{10,11}$/)
  telefone?: string;
}
