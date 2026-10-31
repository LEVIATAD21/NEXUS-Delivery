import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainError } from '../../common/errors/domain-error';
import {
  normalizePagination,
  pageOf,
  PaginationQuery,
} from '../../common/utils/pagination.util';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateProductDto, UpdateProductDto } from './dto/product.dto';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(restaurantId: string, query: PaginationQuery) {
    const { page, pageSize, skip } = normalizePagination(query);
    const where: Prisma.ProductWhereInput = { restauranteId: restaurantId };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        orderBy: [{ categoria: 'asc' }, { nome: 'asc' }],
        skip,
        take: pageSize,
      }),
      this.prisma.product.count({ where }),
    ]);

    return pageOf(items, total, page, pageSize);
  }

  async create(restaurantId: string, dto: CreateProductDto) {
    await this.assertPlanLimit(restaurantId);

    return this.prisma.product.create({
      data: {
        restauranteId: restaurantId,
        nome: dto.nome,
        categoria: dto.categoria ?? 'Geral',
        descricao: dto.descricao,
        precoCents: dto.precoCents,
        imagemUrl: dto.imagemUrl,
        estoque: dto.estoque,
        status: dto.status ?? true,
      },
    });
  }

  async update(
    restaurantId: string,
    productId: string,
    dto: UpdateProductDto,
  ) {
    await this.requireOwned(restaurantId, productId);

    return this.prisma.product.update({
      where: { id: productId },
      data: dto,
    });
  }

  async deactivate(restaurantId: string, productId: string) {
    await this.requireOwned(restaurantId, productId);
    return this.prisma.product.update({
      where: { id: productId },
      data: { status: false },
      select: { id: true, status: true },
    });
  }

  private async requireOwned(restaurantId: string, productId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, restauranteId: restaurantId },
    });
    if (!product) {
      throw DomainError.notFound(
        'PRODUCT_NOT_FOUND',
        'Produto não encontrado neste restaurante',
      );
    }
    return product;
  }

  private async assertPlanLimit(restaurantId: string): Promise<void> {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: {
        plano: { select: { maxProdutos: true } },
        _count: { select: { produtos: true } },
      },
    });

    const max = restaurant?.plano?.maxProdutos;
    if (max !== undefined && max !== null) {
      const count = restaurant?._count.produtos ?? 0;
      if (count >= max) {
        throw DomainError.unprocessable(
          'PLAN_PRODUCT_LIMIT_REACHED',
          `Limite de ${max} produtos do plano atingido`,
        );
      }
    }
  }
}
