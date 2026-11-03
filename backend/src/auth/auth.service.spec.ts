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

describe('AuthService refresh token rotation', () => {
  it('allows only one concurrent request to consume a refresh token', async () => {
    let consumeAttempts = 0;
    const storedToken = {
      id: 'refresh-row-1',
      subjectType: 'CUSTOMER',
      subjectId: 'customer-1',
      tokenHash: 'hashed-refresh-token',
      revogadoEm: null,
      expiraEm: new Date(Date.now() + 60_000),
    };
    const prisma = {
      refreshToken: {
        findUnique: jest.fn().mockResolvedValue(storedToken),
        updateMany: jest.fn().mockImplementation(async () => {
          consumeAttempts += 1;
          return { count: consumeAttempts === 1 ? 1 : 0 };
        }),
        create: jest.fn().mockResolvedValue({}),
      },
      customer: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'customer-1',
          nome: 'Cliente de teste',
          email: 'cliente@example.test',
        }),
      },
    };
    const jwt = { signAsync: jest.fn().mockResolvedValue('new-access-token') };
    const config = {
      adminEmail: 'admin@nexus.local',
      adminPassword: '',
      jwtExpiresIn: '1h',
      refreshTokenTtlDays: 30,
    } as AppConfig;
    const service = new AuthService(
      prisma as unknown as PrismaService,
      jwt as unknown as JwtService,
      config,
    );

    const results = await Promise.allSettled([
      service.refresh('same-refresh-token'),
      service.refresh('same-refresh-token'),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledTimes(2);
    expect(prisma.refreshToken.create).toHaveBeenCalledTimes(1);
  });
});
