import { Module } from '@nestjs/common';
import { APP_CONFIG } from '../../config/app-config.module';
import { AppConfig } from '../../config/app.config';
import { AsaasPaymentProvider } from './providers/asaas.provider';
import { MockPaymentProvider } from './providers/mock.provider';
import {
  PAYMENT_PROVIDER_PORT,
  PaymentProviderPort,
} from './payment-provider.interface';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { ProviderAccountsService } from './provider-accounts.service';

@Module({
  controllers: [PaymentsController],
  providers: [
    MockPaymentProvider,
    AsaasPaymentProvider,
    {
      provide: PAYMENT_PROVIDER_PORT,
      inject: [APP_CONFIG, MockPaymentProvider, AsaasPaymentProvider],
      useFactory: (
        config: AppConfig,
        mock: MockPaymentProvider,
        asaas: AsaasPaymentProvider,
      ): PaymentProviderPort => {
        switch (config.paymentProvider) {
          case 'ASAAS':
            return asaas;
          case 'PAGARME':
          case 'MERCADO_PAGO':
            // Implementações futuras: adicionar provider e retornar aqui.
            throw new Error(
              `Provedor ${config.paymentProvider} ainda não implementado. Use MOCK ou ASAAS.`,
            );
          default:
            return mock;
        }
      },
    },
    ProviderAccountsService,
    PaymentsService,
  ],
  exports: [PAYMENT_PROVIDER_PORT, ProviderAccountsService, PaymentsService],
})
export class PaymentsModule {}
