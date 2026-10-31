import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Idempotent } from '../../common/decorators/idempotent.decorator';
import { CreatePayoutDto, StatementQuery } from './dto/financial.dto';
import { FinancialService } from './financial.service';

@ApiTags('Financeiro')
@ApiBearerAuth()
@Controller()
export class FinancialController {
  constructor(private readonly financial: FinancialService) {}

  @Roles('RESTAURANT')
  @Get('restaurants/me/financials/transactions')
  @ApiOperation({ summary: 'Extrato financeiro do restaurante' })
  restaurantTransactions(
    @CurrentUser() user: AuthUser,
    @Query() query: StatementQuery,
  ) {
    return this.financial.restaurantTransactions(user, query);
  }

  @Roles('COURIER')
  @Get('couriers/me/financials/statement')
  @ApiOperation({ summary: 'Extrato financeiro e saldo do entregador' })
  courierStatement(
    @CurrentUser() user: AuthUser,
    @Query() query: StatementQuery,
  ) {
    return this.financial.courierStatement(user, query);
  }

  @Roles('COURIER')
  @Idempotent()
  @Post('couriers/me/payouts')
  @HttpCode(201)
  @ApiOperation({
    summary: 'Solicita repasse do saldo disponível (PIX/TED)',
  })
  requestPayout(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreatePayoutDto,
  ) {
    return this.financial.requestPayout(user, dto);
  }

  @Roles('COURIER')
  @Get('couriers/me/payouts')
  @ApiOperation({ summary: 'Histórico de repasses do entregador' })
  listPayouts(@CurrentUser() user: AuthUser) {
    return this.financial.listPayouts(user);
  }

  @Roles('ADMIN')
  @Get('admin/financials/reconciliation')
  @ApiOperation({
    summary: 'Conciliação: transações sem lançamento e saldo da plataforma',
  })
  reconciliation() {
    return this.financial.reconciliation();
  }
}
