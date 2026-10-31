import { Inject, Injectable } from '@nestjs/common';
import { PaymentProvider, ProviderAccount } from '@prisma/client';
import { DomainError } from '../../common/errors/domain-error';
import { PrismaService } from '../../prisma/prisma.service';
import {
  PAYMENT_PROVIDER_PORT,
  PaymentProviderPort,
} from './payment-provider.interface';

@Injectable()
export class ProviderAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PAYMENT_PROVIDER_PORT)
    private readonly provider: PaymentProviderPort,
  ) {}

  async onboardRestaurant(restaurant: {
    id: string;
    razaoSocial: string;
    nomeFantasia: string;
    cnpj: string;
    emailFinanceiro: string;
    telefone: string;
  }): Promise<ProviderAccount> {
    return this.onboard({
      ownerType: 'RESTAURANT',
      ownerId: restaurant.id,
      name: restaurant.razaoSocial,
      email: restaurant.emailFinanceiro,
      cpfCnpj: restaurant.cnpj,
      phone: restaurant.telefone,
      companyType: 'LIMITED',
    });
  }

  async onboardCourier(courier: {
    id: string;
    nome: string;
    email: string;
    cpfCnpj: string;
    telefone: string;
  }): Promise<ProviderAccount> {
    return this.onboard({
      ownerType: 'COURIER',
      ownerId: courier.id,
      name: courier.nome,
      email: courier.email,
      cpfCnpj: courier.cpfCnpj,
      phone: courier.telefone,
      companyType: 'INDIVIDUAL',
    });
  }

  async findByOwner(
    ownerType: 'RESTAURANT' | 'COURIER',
    ownerId: string,
  ): Promise<ProviderAccount | null> {
    return this.prisma.providerAccount.findFirst({
      where: { ownerType, ownerId, provider: this.provider.name },
    });
  }

  async requireWallet(
    ownerType: 'RESTAURANT' | 'COURIER',
    ownerId: string,
  ): Promise<ProviderAccount> {
    const account = await this.findByOwner(ownerType, ownerId);
    if (!account || !account.canReceive || !account.walletId) {
      throw new DomainError(
        'PROVIDER_ACCOUNT_NOT_READY',
        'Conta de recebimento não está habilitada no provedor de pagamentos',
        422,
      );
    }
    return account;
  }

  private async onboard(input: {
    ownerType: 'RESTAURANT' | 'COURIER';
    ownerId: string;
    name: string;
    email: string;
    cpfCnpj: string;
    phone?: string;
    companyType?: 'MEI' | 'LIMITED' | 'INDIVIDUAL' | 'ASSOCIATION';
  }): Promise<ProviderAccount> {
    const existing = await this.findByOwner(input.ownerType, input.ownerId);
    if (existing) return existing;

    const created = await this.provider.createSubAccount(input);

    return this.prisma.providerAccount.create({
      data: {
        ownerType: input.ownerType,
        ownerId: input.ownerId,
        provider: this.provider.name as PaymentProvider,
        providerAccountId: created.providerAccountId,
        walletId: created.walletId,
        accountMode: 'SUBACCOUNT',
        status: created.status === 'APPROVED' ? 'APPROVED' : 'PENDING',
        canReceive: created.status === 'APPROVED' && Boolean(created.walletId),
      },
    });
  }
}
