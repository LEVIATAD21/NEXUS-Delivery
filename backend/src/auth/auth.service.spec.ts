import { JwtService } from '@nestjs/jwt';
import { AppConfig } from '../config/app.config';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService explicit login type', () => {
  function createService() {
    const prisma = {
      customer: { findUnique: jest.fn().mockResolvedValue(null) },
      restaurantMember: { findUnique: jest.fn().mockResolvedValue(null) },
      courier: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const jwt = { signAsync: jest.fn().mockResolvedValue('access-token') };
    const config = {
      adminEmail: 'admin@nexus.local',
      adminPassword: '',
      jwtExpiresIn: '1h',
      refreshTokenTtlDays: 30,
    } as AppConfig;

    return {
      service: new AuthService(
        prisma as unknown as PrismaService,
        jwt as unknown as JwtService,
        config,
      ),
      prisma,
    };
  }

  it('queries only the courier table when tipo=COURIER', async () => {
    const { service, prisma } = createService();

    await expect(service.login({
      email: 'courier@example.com',
      senha: 'not-a-real-password',
      tipo: 'COURIER',
    })).rejects.toThrow('Credenciais inválidas');

    expect(prisma.courier.findUnique).toHaveBeenCalledTimes(1);
    expect(prisma.customer.findUnique).not.toHaveBeenCalled();
    expect(prisma.restaurantMember.findUnique).not.toHaveBeenCalled();
  });

  it('queries only the customer table when tipo=CUSTOMER', async () => {
    const { service, prisma } = createService();

    await expect(service.login({
      email: 'customer@example.com',
      senha: 'not-a-real-password',
      tipo: 'CUSTOMER',
    })).rejects.toThrow('Credenciais inválidas');

    expect(prisma.customer.findUnique).toHaveBeenCalledTimes(1);
    expect(prisma.restaurantMember.findUnique).not.toHaveBeenCalled();
    expect(prisma.courier.findUnique).not.toHaveBeenCalled();
  });
});
