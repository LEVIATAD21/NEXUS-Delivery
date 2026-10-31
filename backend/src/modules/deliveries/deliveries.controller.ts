import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { PaginationQuery } from '../../common/utils/pagination.util';
import { DeliveriesService } from './deliveries.service';

@ApiTags('Entregas')
@ApiBearerAuth()
@Roles('COURIER')
@Controller('deliveries')
export class DeliveriesController {
  constructor(private readonly deliveries: DeliveriesService) {}

  @Get('available')
  @ApiOperation({
    summary: 'Ofertas de entrega disponíveis (com distância e remuneração)',
  })
  available(@CurrentUser() user: AuthUser, @Query() query: PaginationQuery) {
    return this.deliveries.available(user, query);
  }

  @Get('me')
  @ApiOperation({ summary: 'Entregas e extrato operacional do entregador' })
  mine(@CurrentUser() user: AuthUser, @Query() query: PaginationQuery) {
    return this.deliveries.myDeliveries(user, query);
  }

  @Post(':id/accept')
  @HttpCode(200)
  @ApiOperation({ summary: 'Aceita a oferta de entrega' })
  accept(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.deliveries.accept(user, id);
  }

  @Post(':id/pickup')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Confirma coleta no restaurante (exige pedido PRONTO)',
  })
  pickup(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.deliveries.pickup(user, id);
  }

  @Post(':id/deliver')
  @HttpCode(200)
  @ApiOperation({ summary: 'Confirma entrega ao cliente' })
  deliver(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.deliveries.deliver(user, id);
  }

  @Post(':id/refuse')
  @HttpCode(200)
  @ApiOperation({ summary: 'Recusa a oferta de entrega' })
  refuse(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.deliveries.refuse(user, id);
  }
}
