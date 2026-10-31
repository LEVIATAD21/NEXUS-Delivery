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

export class RegisterCustomerDto {
  @ApiProperty({ example: 'Ana Souza' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nome!: string;

  @ApiProperty({ example: 'ana@exemplo.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'SenhaForte123', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  senha!: string;

  @ApiPropertyOptional({ example: '11999998888' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{10,11}$/, { message: 'telefone deve conter 10 ou 11 dígitos' })
  telefone?: string;

  @ApiPropertyOptional({ example: '12345678909' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{11}$|^\d{14}$/, { message: 'cpf deve conter 11 dígitos' })
  cpf?: string;
}

export class LoginDto {
  @ApiProperty({ example: 'ana@exemplo.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'SenhaForte123' })
  @IsString()
  @MinLength(1)
  @MaxLength(72)
  senha!: string;

  @ApiPropertyOptional({
    enum: ['CUSTOMER', 'RESTAURANT', 'COURIER', 'ADMIN'],
    description: 'Opcional quando o e-mail é único entre os tipos de conta',
  })
  @IsOptional()
  @IsIn(['CUSTOMER', 'RESTAURANT', 'COURIER', 'ADMIN'])
  tipo?: 'CUSTOMER' | 'RESTAURANT' | 'COURIER' | 'ADMIN';
}

export class RefreshTokenDto {
  @ApiProperty()
  @IsString()
  @MinLength(20)
  refreshToken!: string;
}

export class LogoutDto {
  @ApiProperty()
  @IsString()
  @MinLength(20)
  refreshToken!: string;
}
