import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateCourierDto {
  @ApiProperty({ example: 'João Entregador' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nome!: string;

  @ApiProperty({ example: '12345678909' })
  @Matches(/^\d{11}$|^\d{14}$/, { message: 'cpfCnpj deve ter 11 ou 14 dígitos' })
  cpfCnpj!: string;

  @ApiProperty({ example: 'joao@entregador.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'SenhaForte123', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  senha!: string;

  @ApiProperty({ example: '11988887777' })
  @Matches(/^\d{10,11}$/)
  telefone!: string;

  @ApiPropertyOptional({ example: 'Moto' })
  @IsOptional()
  @IsString()
  veiculo?: string;

  @ApiPropertyOptional({ example: 'AB123456' })
  @IsOptional()
  @IsString()
  habilitacao?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  enderecoResidencial?: string;
}

export class UpdateCourierStatusDto {
  @ApiProperty({ enum: ['ACTIVE', 'SUSPENDED', 'PENDING'] })
  @IsIn(['ACTIVE', 'SUSPENDED', 'PENDING'])
  status!: 'ACTIVE' | 'SUSPENDED' | 'PENDING';
}
