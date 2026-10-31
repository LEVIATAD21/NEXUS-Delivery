import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DeliveryPayer, OrderStatus, PaymentMethod } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateOrderItemDto {
  @ApiProperty()
  @IsUUID()
  produtoId!: string;

  @ApiProperty({ example: 2, minimum: 1, maximum: 50 })
  @IsInt()
  @Min(1)
  @Max(50)
  quantidade!: number;

  @ApiPropertyOptional({ example: 'Sem cebola' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  observacao?: string;
}

export class CreateOrderDto {
  @ApiProperty()
  @IsUUID()
  restauranteId!: string;

  @ApiProperty({ type: [CreateOrderItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  itens!: CreateOrderItemDto[];

  @ApiProperty()
  @IsUUID()
  enderecoId!: string;

  @ApiProperty({ enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  formaPagamento!: PaymentMethod;

  @ApiPropertyOptional({
    enum: DeliveryPayer,
    description:
      'Quem paga a entrega. Padrão: configuração do restaurante (RN-003).',
  })
  @IsOptional()
  @IsEnum(DeliveryPayer)
  pagadorEntrega?: DeliveryPayer;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  observacao?: string;
}

export class CancelOrderDto {
  @ApiPropertyOptional({ example: 'Endereço incorreto' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  motivo?: string;
}

export class ListOrdersQuery {
  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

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

export class RejectOrderDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  motivo?: string;
}

export class OrderIdParam {
  @ApiProperty()
  @IsUUID()
  id!: string;
}

export class CompleteOrderDto {
  @ApiPropertyOptional({ enum: ['CONCLUIDO'] })
  @IsOptional()
  @IsIn(['CONCLUIDO'])
  status?: 'CONCLUIDO';
}
