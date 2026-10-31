import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreatePayoutDto {
  @ApiProperty({ example: 5000, description: 'Valor em centavos' })
  @IsInt()
  @Min(100)
  @Max(100_000_000)
  amountCents!: number;

  @ApiPropertyOptional({
    description:
      'Destino no provedor (walletId). Padrão: carteira da subconta do entregador.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  destinationId?: string;
}

export class StatementQuery {
  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}
