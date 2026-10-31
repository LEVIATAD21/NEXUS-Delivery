import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthService, AuthSession } from '../../auth/auth.service';
import { AuthUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Public } from '../../auth/decorators/public.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { RegisterCustomerDto } from '../../auth/dto/auth.dto';
import { CustomersService } from './customers.service';
import {
  CreateAddressDto,
  UpdateAddressDto,
  UpdateProfileDto,
} from './dto/customer.dto';

@ApiTags('Clientes')
@Controller('customers')
export class CustomersController {
  constructor(
    private readonly customers: CustomersService,
    private readonly auth: AuthService,
  ) {}

  @Public()
  @Post()
  @ApiOperation({ summary: 'Cria conta de cliente (alias de /auth/register)' })
  create(@Body() dto: RegisterCustomerDto): Promise<AuthSession> {
    return this.auth.registerCustomer(dto);
  }

  @Roles('CUSTOMER')
  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Dados do cliente autenticado' })
  me(@CurrentUser() user: AuthUser) {
    return this.customers.me(user.sub);
  }

  @Roles('CUSTOMER')
  @ApiBearerAuth()
  @Patch('me')
  @ApiOperation({ summary: 'Atualiza perfil do cliente' })
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.customers.updateMe(user.sub, dto);
  }

  @Roles('CUSTOMER')
  @ApiBearerAuth()
  @Get('me/addresses')
  @ApiOperation({ summary: 'Lista endereços salvos' })
  listAddresses(@CurrentUser() user: AuthUser) {
    return this.customers.listAddresses(user.sub);
  }

  @Roles('CUSTOMER')
  @ApiBearerAuth()
  @Post('me/addresses')
  @ApiOperation({ summary: 'Cadastra endereço' })
  createAddress(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateAddressDto,
  ) {
    return this.customers.createAddress(user.sub, dto);
  }

  @Roles('CUSTOMER')
  @ApiBearerAuth()
  @Patch('me/addresses/:id')
  @ApiOperation({ summary: 'Atualiza endereço' })
  updateAddress(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.customers.updateAddress(user.sub, id, dto);
  }

  @Roles('CUSTOMER')
  @ApiBearerAuth()
  @Delete('me/addresses/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove endereço' })
  async deleteAddress(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.customers.deleteAddress(user.sub, id);
  }
}
