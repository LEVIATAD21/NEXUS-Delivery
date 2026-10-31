import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { DomainError } from '../../common/errors/domain-error';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/auth.types';
import { AuthService, AuthSession } from '../../auth/auth.service';
import { normalizePagination, pageOf, PaginationQuery } from '../../common/utils/pagination.util';
import { CreateCourierDto } from './dto/courier.dto';

@Injectable()
export class CouriersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  async create(dto: CreateCourierDto): Promise<AuthSession> {
    const existing = await this.prisma.courier.findFirst({
      where: { OR: [{ email: dto.email.toLowerCase() }, { cpfCnpj: dto.cpfCnpj }] },
      select: { id: true },
    });
    if (existing) {
      throw DomainError.conflict(
        'COURIER_ALREADY_EXISTS',
        'E-mail ou CPF/CNPJ já cadastrado',
      );
    }

    const courier = await this.prisma.courier.create({
      data: {
        nome: dto.nome,
        cpfCnpj: dto.cpfCnpj,
        email: dto.email.toLowerCase(),
        senhaHash: await bcrypt.hash(dto.senha, 12),
        telefone: dto.telefone,
        veiculo: dto.veiculo,
        habilitacao: dto.habilitacao,
        enderecoResidencial: dto.enderecoResidencial,
        statusCadastro: 'PENDING',
      },
    });

    return this.auth.issueForSubject({
      sub: courier.id,
      subjectType: 'COURIER',
      role: 'COURIER',
      name: courier.nome,
      email: courier.email,
      courierId: courier.id,
    });
  }

  async me(user: AuthUser) {
    return this.prisma.courier.findUniqueOrThrow({
      where: { id: user.courierId },
      select: {
        id: true,
        nome: true,
        email: true,
        telefone: true,
        cpfCnpj: true,
        statusCadastro: true,
        veiculo: true,
        habilitacao: true,
        criadoEm: true,
      },
    });
  }

  async list(query: PaginationQuery) {
    const { page, pageSize, skip } = normalizePagination(query);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.courier.findMany({
        select: {
          id: true,
          nome: true,
          email: true,
          telefone: true,
          statusCadastro: true,
          veiculo: true,
          criadoEm: true,
        },
        orderBy: { criadoEm: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.courier.count(),
    ]);
    return pageOf(items, total, page, pageSize);
  }

  async updateStatus(courierId: string, status: 'ACTIVE' | 'SUSPENDED' | 'PENDING') {
    const courier = await this.prisma.courier.findUnique({
      where: { id: courierId },
    });
    if (!courier) {
      throw DomainError.notFound('COURIER_NOT_FOUND', 'Entregador não encontrado');
    }

    return this.prisma.courier.update({
      where: { id: courierId },
      data: { statusCadastro: status },
      select: { id: true, nome: true, statusCadastro: true },
    });
  }

  async joinRestaurant(user: AuthUser, restaurantId: string) {
    const restaurant = await this.prisma.restaurant.findFirst({
      where: { id: restaurantId, statusConta: 'ACTIVE' },
      select: { id: true },
    });
    if (!restaurant) {
      throw DomainError.notFound(
        'RESTAURANT_NOT_FOUND',
        'Restaurante não encontrado',
      );
    }

    await this.prisma.courierRestaurant.upsert({
      where: {
        entregadorId_restauranteId: {
          entregadorId: user.courierId as string,
          restauranteId: restaurantId,
        },
      },
      create: {
        entregadorId: user.courierId as string,
        restauranteId: restaurantId,
      },
      update: { ativo: true },
    });

    return { restauranteId: restaurantId, ativo: true };
  }
}
