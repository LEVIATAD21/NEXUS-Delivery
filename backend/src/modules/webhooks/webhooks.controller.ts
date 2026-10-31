import {
  Body,
  Controller,
  HttpCode,
  Param,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { Public } from '../../auth/decorators/public.decorator';
import { ProviderWebhookPayload } from '../payments/payment-provider.interface';
import { WebhooksService } from './webhooks.service';

@ApiTags('Webhooks')
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooks: WebhooksService) {}

  @Public()
  @Post(':provider')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Recebe webhook do provedor (autenticado e idempotente)',
    description:
      'Eventos duplicados são ignorados. Pagamento só é confirmado aqui.',
  })
  handle(
    @Param('provider') provider: string,
    @Req() request: RawBodyRequest<Request>,
    @Body() payload: ProviderWebhookPayload,
  ) {
    return this.webhooks.handle(
      provider,
      request.headers,
      request.rawBody,
      payload,
    );
  }
}
