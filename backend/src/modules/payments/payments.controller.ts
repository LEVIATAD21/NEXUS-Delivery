import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Idempotent } from '../../common/decorators/idempotent.decorator';
import { CreatePaymentIntentDto, RefundDto } from './dto/payment.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Pagamentos')
@ApiBearerAuth()
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Roles('CUSTOMER')
  @Idempotent()
  @Post('intents')
  @ApiOperation({
    summary: 'Cria (ou retorna) o PaymentIntent do pedido',
    description:
      'Exige header Idempotency-Key. O valor é sempre recalculado no servidor.',
  })
  createIntent(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreatePaymentIntentDto,
  ) {
    return this.payments.createIntent(user, dto);
  }

  @Roles('CUSTOMER', 'RESTAURANT', 'ADMIN')
  @Get('intents/:pid')
  @ApiOperation({ summary: 'Consulta status do PaymentIntent' })
  view(
    @CurrentUser() user: AuthUser,
    @Param('pid', new ParseUUIDPipe()) pid: string,
  ) {
    return this.payments.viewForUser(user, pid);
  }

  @Roles('RESTAURANT', 'ADMIN')
  @Idempotent()
  @Post(':intentId/refunds')
  @ApiOperation({
    summary: 'Solicita estorno (admin ou restaurante)',
    description: 'Estornos parciais ou totais; confirmação vem por webhook.',
  })
  refund(
    @CurrentUser() user: AuthUser,
    @Param('intentId', new ParseUUIDPipe()) intentId: string,
    @Body() dto: RefundDto,
  ) {
    return this.payments.requestRefund(user, intentId, dto);
  }
}
