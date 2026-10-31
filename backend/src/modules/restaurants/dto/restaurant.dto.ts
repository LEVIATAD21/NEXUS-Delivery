import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { DeliveryPayer } from '@prisma/client';
import {
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateRestaurantDto {
  @ApiProperty({ example: 'Nexus Foods LTDA' })
  @IsString()
  @MinLength(3)
  @MaxLength(160)
  razaoSocial!: string;

  @ApiProperty({ example: '12345678000190' })
  @Matches(/^\d{14}$/, { message: 'cnpj deve conter 14 dígitos' })
  cnpj!: string;

  @ApiProperty({ example: 'Cantina da Praça' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nomeFantasia!: string;

  @ApiProperty({ example: 'Rua das Flores' })
  @IsString()
  endereco!: string;

  @ApiPropertyOptional({ example: '120' })
  @IsOptional()
  @IsString()
  numero?: string;

  @ApiPropertyOptional({ example: 'Centro' })
  @IsOptional()
  @IsString()
  bairro?: string;

  @ApiProperty({ example: 'São Paulo' })
  @IsString()
  cidade!: string;

  @ApiProperty({ example: 'SP' })
  @Matches(/^[A-Z]{2}$/)
  uf!: string;

  @ApiProperty({ example: '01001000' })
  @Matches(/^\d{8}$/, { message: 'cep deve conter 8 dígitos' })
  cep!: string;

  @ApiProperty({ example: '1133334444' })
  @Matches(/^\d{10,11}$/)
  telefone!: string;

  @ApiProperty({ example: 'financeiro@cantina.com' })
  @IsString()
  emailFinanceiro!: string;

  @ApiProperty({ example: 'SenhaForte123', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  senha!: string;

  @ApiPropertyOptional({ example: -23.5505 })
  @IsOptional()
  @IsLatitude()
  lat?: number;

  @ApiPropertyOptional({ example: -46.6333 })
  @IsOptional()
  @IsLongitude()
  lon?: number;

  @ApiPropertyOptional({ enum: DeliveryPayer })
  @IsOptional()
  @IsEnum(DeliveryPayer)
  rateioEntrega?: DeliveryPayer;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  planoId?: string;
}

export class UpdateRestaurantDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nomeFantasia?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  endereco?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  numero?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  bairro?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cidade?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^[A-Z]{2}$/)
  uf?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^\d{8}$/)
  cep?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^\d{10,11}$/)
  telefone?: string;

  @ApiPropertyOptional({ enum: DeliveryPayer })
  @IsOptional()
  @IsEnum(DeliveryPayer)
  rateioEntrega?: DeliveryPayer;

  @ApiPropertyOptional({ description: 'Latitude da loja' })
  @IsOptional()
  @IsLatitude()
  lat?: number;

  @ApiPropertyOptional({ description: 'Longitude da loja' })
  @IsOptional()
  @IsLongitude()
  lon?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  taxaBaseCents?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  taxaPorKmCents?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  taxaMinimaCents?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  remuneracaoBaseCents?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  remuneracaoPorKmCents?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  remuneracaoMinimaCents?: number;
}

export class SubscribeDto {
  @ApiProperty()
  @IsUUID()
  planoId!: string;
}

export class CreateMemberDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  nome!: string;

  @ApiProperty()
  @IsEmail()
  email!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  senha!: string;

  @ApiPropertyOptional({ enum: ['MANAGER', 'STAFF'] })
  @IsOptional()
  @IsIn(['MANAGER', 'STAFF'])
  papel?: 'MANAGER' | 'STAFF';
}

export class ListRestaurantsQuery {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cidade?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  busca?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}
