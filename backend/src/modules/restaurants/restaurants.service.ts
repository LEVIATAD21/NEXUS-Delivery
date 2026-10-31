import { Injectable } from '@nestjs/common';
import { DeliveryPayer, Prisma, Restaurant } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { DomainError } from '../../common/errors/domain-error';
import { pageOf, normalizePagination } from '../../common/utils/pagination.util';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/auth.types';
import { ProviderAccountsService } from '../payments/provider-accounts.service';
import {
  CreateMemberDto,
  CreateRestaurantDto,
  ListRestaurantsQuery,
  SubscribeDto,
  UpdateRestaurantDto,
} from './dto/restaurant.dto';

const RESTAURANT_PUBLIC_SELECT = {
  id: true,
  nomeFantasia: true,
  endereco: true,
  numero: true,
  bairro: true,
  cidade: true,
  uf: true,
  cep: true,
  telefone: true,
  lat: true,
  lon: true,
  statusConta: true,
  rateioEntrega: true,
  taxaBaseCents: true,
  taxaPorKmCents: true,
  taxaMinimaCents: true,
  remuneracaoBaseCents: true,
  remuneracaoPorKmCents: true,
  remuneracaoMinimaCents: true,
  planoId: true,
  criadoEm: true,
} satisfies Prisma.RestaurantSelect;

const RESTAURANT_SELF_SELECT = {
  ...RESTAURANT_PUBLIC_SELECT,
  razaoSocial: true,
  cnpj: true,
  emailFinanceiro: true,
  atualizadoEm: true,
  plano: { select: { id: true, nome: true, precoCents: true } },
  assinatura: {
    select: { id: true, status: true, inicioEm: true, fimEm: true },
  },
} satisfies Prisma.RestaurantSelect;

@Injectable()
export class RestaurantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly providerAccounts: ProviderAccountsService,
  ) {}

  async create(dto: CreateRestaurantDto): Promise<unknown> {
    const existing = await this.prisma.restaurant.findFirst({
      where: {
        OR: [
          { cnpj: dto.cnpj },
          { emailFinanceiro: dto.emailFinanceiro.toLowerCase() },
        ],
      },
      select: { id: true },
    });
    if (existing) {
      throw DomainError.conflict(
        'RESTAURANT_ALREADY_EXISTS',
        'CNPJ ou e-mail financeiro já cadastrado',
      );
    }

    if (dto.planoId) {
      const plan = await this.prisma.plan.findUnique({
        where: { id: dto.planoId },
      });
      if (!plan?.ativo) {
        throw DomainError.unprocessable(
          'PLAN_NOT_AVAILABLE',
          'Plano indisponível',
        );
      }
    }

    const passwordHash = await bcrypt.hash(dto.senha, 12);

    const restaurant = await this.prisma.$transaction(async (tx) => {
      const created = await tx.restaurant.create({
        data: {
          razaoSocial: dto.razaoSocial,
          cnpj: dto.cnpj,
          nomeFantasia: dto.nomeFantasia,
          endereco: dto.endereco,
          numero: dto.numero,
          bairro: dto.bairro,
          cidade: dto.cidade,
          uf: dto.uf,
          cep: dto.cep,
          telefone: dto.telefone,
          emailFinanceiro: dto.emailFinanceiro.toLowerCase(),
          senhaHash: passwordHash,
          lat: dto.lat,
          lon: dto.lon,
          rateioEntrega: dto.rateioEntrega ?? DeliveryPayer.CUSTOMER,
          planoId: dto.planoId,
          statusConta: 'PENDING',
        },
      });

      await tx.restaurantMember.create({
        data: {
          restauranteId: created.id,
          nome: dto.nomeFantasia,
          email: dto.emailFinanceiro.toLowerCase(),
          senhaHash: passwordHash,
          papel: 'OWNER',
        },
      });

      return created;
    });

    return this.prisma.restaurant.findUniqueOrThrow({
      where: { id: restaurant.id },
      select: RESTAURANT_SELF_SELECT,
    });
  }

  async list(query: ListRestaurantsQuery) {
    const { page, pageSize, skip } = normalizePagination(query);
    const where: Prisma.RestaurantWhereInput = {
      statusConta: 'ACTIVE',
      ...(query.cidade
        ? { cidade: { equals: query.cidade, mode: 'insensitive' } }
        : {}),
      ...(query.busca
        ? {
            OR: [
              { nomeFantasia: { contains: query.busca, mode: 'insensitive' } },
              {
                produtos: {
                  some: {
                    nome: { contains: query.busca, mode: 'insensitive' },
                    status: true,
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.restaurant.findMany({
        where,
        select: RESTAURANT_PUBLIC_SELECT,
        orderBy: { nomeFantasia: 'asc' },
        skip,
        take: pageSize,
      }),
      this.prisma.restaurant.count({ where }),
    ]);

    return pageOf(items, total, page, pageSize);
  }

  async getPublic(id: string) {
    const restaurant = await this.prisma.restaurant.findFirst({
      where: { id, statusConta: 'ACTIVE' },
      select: RESTAURANT_PUBLIC_SELECT,
    });
    if (!restaurant) {
      throw DomainError.notFound(
        'RESTAURANT_NOT_FOUND',
        'Restaurante não encontrado',
      );
    }
    return restaurant;
  }

  async getMenu(restaurantId: string) {
    const restaurant = await this.prisma.restaurant.findFirst({
      where: { id: restaurantId, statusConta: 'ACTIVE' },
      select: {
        id: true,
        nomeFantasia: true,
        rateioEntrega: true,
        produtos: {
          where: { status: true },
          orderBy: [{ categoria: 'asc' }, { nome: 'asc' }],
          select: {
            id: true,
            nome: true,
            descricao: true,
            categoria: true,
            precoCents: true,
            imagemUrl: true,
            estoque: true,
            status: true,
          },
        },
      },
    });

    if (!restaurant) {
      throw DomainError.notFound(
        'RESTAURANT_NOT_FOUND',
        'Restaurante não encontrado',
      );
    }

    const categorias = new Map<string, typeof restaurant.produtos>();
    for (const produto of restaurant.produtos) {
      const list = categorias.get(produto.categoria) ?? [];
      list.push(produto);
      categorias.set(produto.categoria, list);
    }

    return {
      restauranteId: restaurant.id,
      nomeFantasia: restaurant.nomeFantasia,
      rateioEntrega: restaurant.rateioEntrega,
      categorias: [...categorias.entries()].map(([nome, produtos]) => ({
        nome,
        produtos,
      })),
    };
  }

  async me(user: AuthUser) {
    return this.prisma.restaurant.findUniqueOrThrow({
      where: { id: user.restaurantId },
      select: RESTAURANT_SELF_SELECT,
    });
  }

  async updateMe(user: AuthUser, dto: UpdateRestaurantDto) {
    const current = await this.prisma.restaurant.findUniqueOrThrow({
      where: { id: user.restaurantId },
    });

    this.assertPricingConsistency(current, dto);

    await this.prisma.restaurant.update({
      where: { id: current.id },
      data: {
        nomeFantasia: dto.nomeFantasia,
        endereco: dto.endereco,
        numero: dto.numero,
        bairro: dto.bairro,
        cidade: dto.cidade,
        uf: dto.uf,
        cep: dto.cep,
        telefone: dto.telefone,
        rateioEntrega: dto.rateioEntrega,
        lat: dto.lat,
        lon: dto.lon,
        taxaBaseCents: dto.taxaBaseCents,
        taxaPorKmCents: dto.taxaPorKmCents,
        taxaMinimaCents: dto.taxaMinimaCents,
        remuneracaoBaseCents: dto.remuneracaoBaseCents,
        remuneracaoPorKmCents: dto.remuneracaoPorKmCents,
        remuneracaoMinimaCents: dto.remuneracaoMinimaCents,
      },
    });

    await this.audit(user, 'RESTAURANT_UPDATED', 'restaurant', current.id, {
      fields: Object.keys(dto),
    });

    return this.me(user);
  }

  async plans() {
    return this.prisma.plan.findMany({
      where: { ativo: true },
      orderBy: { precoCents: 'asc' },
      select: {
        id: true,
        nome: true,
        descricao: true,
        precoCents: true,
        maxProdutos: true,
        funcionalidades: true,
      },
    });
  }

  async subscribe(user: AuthUser, dto: SubscribeDto) {
    const plan = await this.prisma.plan.findFirst({
      where: { id: dto.planoId, ativo: true },
    });
    if (!plan) {
      throw DomainError.unprocessable(
        'PLAN_NOT_AVAILABLE',
        'Plano indisponível',
      );
    }

    // RN-014: mensalidade é cobrada fora do split de entregas e não apaga dados.
    const subscription = await this.prisma.subscription.upsert({
      where: { restauranteId: user.restaurantId as string },
      create: {
        restauranteId: user.restaurantId as string,
        planoId: plan.id,
        status: plan.precoCents === 0 ? 'ACTIVE' : 'PENDING_PAYMENT',
      },
      update: {
        planoId: plan.id,
        status: plan.precoCents === 0 ? 'ACTIVE' : 'PENDING_PAYMENT',
      },
    });

    await this.prisma.restaurant.update({
      where: { id: user.restaurantId },
      data: { planoId: plan.id },
    });

    if (plan.precoCents > 0) {
      await this.prisma.financialTransaction.create({
        data: {
          restauranteId: user.restaurantId,
          tipo: 'MENSALIDADE',
          valorCents: plan.precoCents,
          valorLiquidoCents: plan.precoCents,
          estado: 'PENDENTE',
          descricao: `Mensalidade do plano ${plan.nome}`,
        },
      });
    }

    return {
      subscription,
      plan: { id: plan.id, nome: plan.nome, precoCents: plan.precoCents },
    };
  }

  async onboard(user: AuthUser) {
    const restaurant = await this.prisma.restaurant.findUniqueOrThrow({
      where: { id: user.restaurantId },
    });

    if (!restaurant.lat || !restaurant.lon) {
      throw DomainError.unprocessable(
        'RESTAURANT_LOCATION_REQUIRED',
        'Informe latitude e longitude da loja antes do onboarding financeiro',
      );
    }

    const account = await this.providerAccounts.onboardRestaurant(restaurant);

    await this.audit(
      user,
      'PROVIDER_ACCOUNT_ONBOARDED',
      'provider_account',
      account.id,
      { status: account.status },
    );

    return {
      id: account.id,
      provider: account.provider,
      status: account.status,
      canReceive: account.canReceive,
      walletId: account.walletId,
    };
  }

  async listMembers(user: AuthUser) {
    const members = await this.prisma.restaurantMember.findMany({
      where: { restauranteId: user.restaurantId },
      select: {
        id: true,
        nome: true,
        email: true,
        papel: true,
        ativo: true,
        criadoEm: true,
      },
      orderBy: { criadoEm: 'asc' },
    });
    return members;
  }

  async createMember(user: AuthUser, dto: CreateMemberDto) {
    if (user.memberRole !== 'OWNER' && user.memberRole !== 'MANAGER') {
      throw DomainError.forbidden(
        'MEMBERS_FORBIDDEN',
        'Apenas proprietário ou gerente pode cadastrar funcionários',
      );
    }

    const member = await this.prisma.restaurantMember.create({
      data: {
        restauranteId: user.restaurantId as string,
        nome: dto.nome,
        email: dto.email.toLowerCase(),
        senhaHash: await bcrypt.hash(dto.senha, 12),
        papel: dto.papel ?? 'STAFF',
      },
      select: { id: true, nome: true, email: true, papel: true, ativo: true },
    });

    await this.audit(user, 'MEMBER_CREATED', 'restaurant_member', member.id);
    return member;
  }

  async deactivateMember(user: AuthUser, memberId: string) {
    if (user.memberRole !== 'OWNER') {
      throw DomainError.forbidden(
        'MEMBERS_FORBIDDEN',
        'Apenas o proprietário pode desativar funcionários',
      );
    }
    if (memberId === user.sub) {
      throw DomainError.unprocessable(
        'MEMBERS_SELF_DEACTIVATE',
        'Você não pode desativar sua própria conta',
      );
    }

    const member = await this.prisma.restaurantMember.findFirst({
      where: { id: memberId, restauranteId: user.restaurantId },
    });
    if (!member) {
      throw DomainError.notFound(
        'MEMBER_NOT_FOUND',
        'Funcionário não encontrado',
      );
    }

    await this.prisma.restaurantMember.update({
      where: { id: member.id },
      data: { ativo: false },
    });

    await this.audit(user, 'MEMBER_DEACTIVATED', 'restaurant_member', member.id);
    return { id: member.id, ativo: false };
  }

  private assertPricingConsistency(
    current: Restaurant,
    dto: UpdateRestaurantDto,
  ): void {
    const next = {
      taxaBaseCents: dto.taxaBaseCents ?? current.taxaBaseCents,
      taxaPorKmCents: dto.taxaPorKmCents ?? current.taxaPorKmCents,
      taxaMinimaCents: dto.taxaMinimaCents ?? current.taxaMinimaCents,
      remuneracaoBaseCents:
        dto.remuneracaoBaseCents ?? current.remuneracaoBaseCents,
      remuneracaoPorKmCents:
        dto.remuneracaoPorKmCents ?? current.remuneracaoPorKmCents,
      remuneracaoMinimaCents:
        dto.remuneracaoMinimaCents ?? current.remuneracaoMinimaCents,
    };

    if (
      next.remuneracaoMinimaCents > next.taxaMinimaCents ||
      next.remuneracaoBaseCents > next.taxaBaseCents ||
      next.remuneracaoPorKmCents > next.taxaPorKmCents
    ) {
      throw DomainError.unprocessable(
        'PRICING_INVALID_CONFIG',
        'A remuneração do entregador não pode exceder a taxa de entrega cobrada',
      );
    }
  }

  private async audit(
    user: AuthUser,
    acao: string,
    entidade: string,
    entidadeId: string,
    metadata?: Prisma.InputJsonValue,
  ): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        atorTipo: user.subjectType,
        atorId: user.sub,
        acao,
        entidade,
        entidadeId,
        metadata,
      },
    });
  }
}
