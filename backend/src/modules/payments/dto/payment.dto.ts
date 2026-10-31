import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreatePaymentIntentDto {
  @ApiProperty()
  @IsUUID()
  pedidoId!: string;

  @ApiPropertyOptional({
    enum: PaymentMethod,
    description: 'Padrão: forma de pagamento escolhida no pedido',
  })
  @IsOptional()
  @IsEnum(PaymentMethod)
  formaPagamento?: PaymentMethod;
}

export class RefundDto {
  @ApiPropertyOptional({
    description:
      'Valor do estorno em centavos. Omitido = estorno total do intent.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000_000)
  valorCents?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  motivo?: string;
}
