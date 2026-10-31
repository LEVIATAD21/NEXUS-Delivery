import { Injectable } from '@nestjs/common';
import { DomainError } from '../../common/errors/domain-error';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateAddressDto,
  UpdateAddressDto,
  UpdateProfileDto,
} from './dto/customer.dto';

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async me(customerId: string) {
    return this.prisma.customer.findUniqueOrThrow({
      where: { id: customerId },
      select: {
        id: true,
        nome: true,
        email: true,
        telefone: true,
        criadoEm: true,
        enderecos: { orderBy: [{ principal: 'desc' }, { criadoEm: 'asc' }] },
      },
    });
  }

  async updateMe(customerId: string, dto: UpdateProfileDto) {
    return this.prisma.customer.update({
      where: { id: customerId },
      data: { nome: dto.nome, telefone: dto.telefone },
      select: { id: true, nome: true, email: true, telefone: true },
    });
  }

  async listAddresses(customerId: string) {
    return this.prisma.address.findMany({
      where: { clienteId: customerId },
      orderBy: [{ principal: 'desc' }, { criadoEm: 'asc' }],
    });
  }

  async createAddress(customerId: string, dto: CreateAddressDto) {
    return this.prisma.$transaction(async (tx) => {
      const count = await tx.address.count({ where: { clienteId: customerId } });
      const principal = dto.principal ?? count === 0;

      if (principal) {
        await tx.address.updateMany({
          where: { clienteId: customerId, principal: true },
          data: { principal: false },
        });
      }

      return tx.address.create({
        data: {
          clienteId: customerId,
          apelido: dto.apelido,
          rua: dto.rua,
          numero: dto.numero,
          complemento: dto.complemento,
          bairro: dto.bairro,
          cidade: dto.cidade,
          uf: dto.uf,
          cep: dto.cep,
          lat: dto.lat,
          lon: dto.lon,
          principal,
        },
      });
    });
  }

  async updateAddress(
    customerId: string,
    addressId: string,
    dto: UpdateAddressDto,
  ) {
    await this.requireOwnedAddress(customerId, addressId);

    return this.prisma.$transaction(async (tx) => {
      if (dto.principal) {
        await tx.address.updateMany({
          where: { clienteId: customerId, principal: true },
          data: { principal: false },
        });
      }

      return tx.address.update({
        where: { id: addressId },
        data: {
          apelido: dto.apelido,
          rua: dto.rua,
          numero: dto.numero,
          complemento: dto.complemento,
          bairro: dto.bairro,
          cidade: dto.cidade,
          uf: dto.uf,
          cep: dto.cep,
          lat: dto.lat,
          lon: dto.lon,
          principal: dto.principal,
        },
      });
    });
  }

  async deleteAddress(customerId: string, addressId: string) {
    await this.requireOwnedAddress(customerId, addressId);
    await this.prisma.address.delete({ where: { id: addressId } });
  }

  private async requireOwnedAddress(customerId: string, addressId: string) {
    const address = await this.prisma.address.findFirst({
      where: { id: addressId, clienteId: customerId },
    });
    if (!address) {
      throw DomainError.notFound('ADDRESS_NOT_FOUND', 'Endereço não encontrado');
    }
    return address;
  }
}
