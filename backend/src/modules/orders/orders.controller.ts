import {
  Body,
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
import { Idempotent } from '../../common/decorators/idempotent.decorator';
import {
  CancelOrderDto,
  CreateOrderDto,
  ListOrdersQuery,
  RejectOrderDto,
} from './dto/order.dto';
import { OrdersService } from './orders.service';

@ApiTags('Pedidos')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Roles('CUSTOMER')
  @Idempotent()
  @Post()
  @ApiOperation({
    summary: 'Cria pedido com preços e entrega calculados no servidor',
    description:
      'Exige header Idempotency-Key. Valores enviados pelo app são ignorados.',
  })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto) {
    return this.orders.create(user, dto);
  }

  @Roles('CUSTOMER', 'RESTAURANT', 'COURIER', 'ADMIN')
  @Get()
  @ApiOperation({ summary: 'Lista pedidos conforme o escopo do usuário' })
  list(@CurrentUser() user: AuthUser, @Query() query: ListOrdersQuery) {
    return this.orders.list(user, query);
  }

  @Roles('CUSTOMER', 'RESTAURANT', 'COURIER', 'ADMIN')
  @Get(':id')
  @ApiOperation({ summary: 'Detalhe do pedido (com entrega e pagamento)' })
  detail(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.orders.getById(user, id);
  }

  @Roles('RESTAURANT')
  @Post(':id/accept')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Restaurante aceita o pedido e cria a entrega',
  })
  accept(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.orders.accept(user, id);
  }

  @Roles('RESTAURANT')
  @Post(':id/reject')
  @HttpCode(200)
  @ApiOperation({ summary: 'Restaurante recusa o pedido e devolve estoque' })
  reject(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RejectOrderDto,
  ) {
    return this.orders.reject(user, id, dto);
  }

  @Roles('RESTAURANT')
  @Post(':id/preparing')
  @HttpCode(200)
  @ApiOperation({ summary: 'Restaurante inicia o preparo' })
  preparing(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.orders.setStatus(user, id, 'PREPARANDO');
  }

  @Roles('RESTAURANT')
  @Post(':id/ready')
  @HttpCode(200)
  @ApiOperation({ summary: 'Restaurante marca pedido pronto para coleta' })
  ready(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.orders.setStatus(user, id, 'PRONTO');
  }

  @Roles('RESTAURANT')
  @Post(':id/complete')
  @HttpCode(200)
  @ApiOperation({ summary: 'Restaurante conclui pedido já entregue' })
  complete(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.orders.setStatus(user, id, 'CONCLUIDO');
  }

  @Roles('CUSTOMER', 'RESTAURANT', 'ADMIN')
  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Cancela pedido (somente antes da coleta)',
    description:
      'Cancelamento com pagamento confirmado dispara estorno automático.',
  })
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CancelOrderDto,
  ) {
    return this.orders.cancel(user, id, dto);
  }
}
