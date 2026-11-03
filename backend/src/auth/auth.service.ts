import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { SubjectType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { DomainError } from '../common/errors/domain-error';
import { randomToken, sha256 } from '../common/utils/crypto.util';
import { PrismaService } from '../prisma/prisma.service';
import { APP_CONFIG } from '../config/app-config.module';
import { AppConfig } from '../config/app.config';
import { Inject } from '@nestjs/common';
import { AuthRole, AuthUser } from './auth.types';
import { LoginDto, RegisterCustomerDto } from './dto/auth.dto';

const BCRYPT_ROUNDS = 12;

export interface AuthTokens {
  accessToken: string;
  refreshToken: string | null;
  expiresIn: string;
  tokenType: 'Bearer';
}

export interface AuthSession extends AuthTokens {
  user: {
    id: string;
    name: string;
    email: string;
    role: AuthRole;
    restaurantId?: string;
    courierId?: string;
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, BCRYPT_ROUNDS);
  }

  async registerCustomer(dto: RegisterCustomerDto): Promise<AuthSession> {
    const existing = await this.prisma.customer.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (existing) {
      throw DomainError.conflict('AUTH_EMAIL_IN_USE', 'E-mail já cadastrado');
    }

    let customer: Awaited<ReturnType<PrismaService['customer']['create']>>;
    try {
      customer = await this.prisma.customer.create({
        data: {
          nome: dto.nome,
          email: dto.email.toLowerCase(),
          senhaHash: await this.hashPassword(dto.senha),
          telefone: dto.telefone,
          cpf: dto.cpf,
        },
      });
    } catch (error) {
      // A consulta anterior melhora a mensagem, mas não elimina a corrida:
      // a constraint UNIQUE do PostgreSQL é a autoridade final.
      const prismaError = error as {
        code?: unknown;
        meta?: { target?: unknown };
      };
      if (prismaError.code === 'P2002') {
        const target = Array.isArray(prismaError.meta?.target)
          ? prismaError.meta.target.join(',').toLowerCase()
          : String(prismaError.meta?.target ?? '').toLowerCase();

        if (target.includes('email')) {
          throw DomainError.conflict(
            'AUTH_EMAIL_IN_USE',
            'E-mail já cadastrado',
          );
        }
        if (target.includes('cpf')) {
          throw DomainError.conflict(
            'AUTH_CPF_IN_USE',
            'CPF já cadastrado',
          );
        }
      }
      throw error;
    }

    const user: AuthUser = {
      sub: customer.id,
      subjectType: 'CUSTOMER',
      role: 'CUSTOMER',
      name: customer.nome,
      email: customer.email,
    };

    return this.buildSession(user);
  }

  async login(dto: LoginDto): Promise<AuthSession> {
    const email = dto.email.toLowerCase();

    if (dto.tipo === 'ADMIN' || email === this.config.adminEmail.toLowerCase()) {
      return this.loginAdmin(email, dto.senha);
    }

    // Quando o cliente informa o tipo da conta, consulta somente a tabela
    // correspondente. Isso evita leituras desnecessárias e verificações
    // sequenciais de bcrypt em logins de restaurante/entregador.
    if (dto.tipo) {
      let session: AuthSession | null = null;
      switch (dto.tipo) {
        case 'CUSTOMER':
          session = await this.tryCustomer(email, dto.senha);
          break;
        case 'RESTAURANT':
          session = await this.tryRestaurantMember(email, dto.senha);
          break;
        case 'COURIER':
          session = await this.tryCourier(email, dto.senha);
          break;
      }

      if (session) return session;
      throw DomainError.unauthorized(
        'AUTH_INVALID_CREDENTIALS',
        'Credenciais inválidas',
      );
    }

    // Compatibilidade: sem tipo explícito, mantém a busca legada por e-mail.
    const candidates: Array<() => Promise<AuthSession | null>> = [
      () => this.tryCustomer(email, dto.senha),
      () => this.tryRestaurantMember(email, dto.senha),
      () => this.tryCourier(email, dto.senha),
    ];

    for (const candidate of candidates) {
      const session = await candidate();
      if (session) return session;
    }

    throw DomainError.unauthorized(
      'AUTH_INVALID_CREDENTIALS',
      'Credenciais inválidas',
    );
  }

  async loginRestaurant(
    restaurantId: string,
    dto: LoginDto,
  ): Promise<AuthSession> {
    const email = dto.email.toLowerCase();
    const member = await this.prisma.restaurantMember.findFirst({
      where: { email, restauranteId: restaurantId, ativo: true },
      include: { restaurante: true },
    });

    if (!member || !(await bcrypt.compare(dto.senha, member.senhaHash))) {
      throw DomainError.unauthorized(
        'AUTH_INVALID_CREDENTIALS',
        'Credenciais inválidas',
      );
    }

    return this.buildSession(this.memberToUser(member));
  }

  async refresh(refreshToken: string): Promise<AuthSession> {
    const tokenHash = sha256(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });

    if (!stored || stored.revogadoEm || stored.expiraEm <= new Date()) {
      throw DomainError.unauthorized(
        'AUTH_REFRESH_INVALID',
        'Refresh token inválido ou expirado',
      );
    }

    const user = await this.loadSubject(stored.subjectType, stored.subjectId);
    if (!user) {
      throw DomainError.unauthorized(
        'AUTH_SUBJECT_NOT_FOUND',
        'Conta não encontrada ou inativa',
      );
    }

    // Consome o refresh token com compare-and-set: somente uma requisição
    // concorrente pode alterar revogadoEm de null para uma data.
    const consumed = await this.prisma.refreshToken.updateMany({
      where: {
        id: stored.id,
        revogadoEm: null,
        expiraEm: { gt: new Date() },
      },
      data: { revogadoEm: new Date() },
    });

    if (consumed.count !== 1) {
      throw DomainError.unauthorized(
        'AUTH_REFRESH_INVALID',
        'Refresh token inválido, expirado ou já utilizado',
      );
    }

    return this.buildSession(user);
  }

  async logout(refreshToken: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(refreshToken), revogadoEm: null },
      data: { revogadoEm: new Date() },
    });
  }

  private async loginAdmin(
    email: string,
    password: string,
  ): Promise<AuthSession> {
    const configuredEmail = this.config.adminEmail.toLowerCase();
    const configuredPassword = this.config.adminPassword;

    if (!configuredPassword || email !== configuredEmail) {
      throw DomainError.unauthorized(
        'AUTH_INVALID_CREDENTIALS',
        'Credenciais inválidas',
      );
    }

    const valid = configuredPassword.startsWith('$2')
      ? await bcrypt.compare(password, configuredPassword).catch(() => false)
      : password === configuredPassword;
    if (!valid) {
      throw DomainError.unauthorized(
        'AUTH_INVALID_CREDENTIALS',
        'Credenciais inválidas',
      );
    }

    const admin: AuthUser = {
      sub: randomUUID(),
      subjectType: 'ADMIN',
      role: 'ADMIN',
      name: 'Administrador NEXUS',
      email: configuredEmail,
    };

    return {
      ...(await this.signAccessToken(admin)),
      refreshToken: null,
      user: {
        id: admin.sub,
        name: admin.name,
        email: admin.email,
        role: 'ADMIN',
      },
    };
  }

  private async tryCustomer(
    email: string,
    password: string,
  ): Promise<AuthSession | null> {
    const customer = await this.prisma.customer.findUnique({
      where: { email },
    });
    if (!customer || !(await bcrypt.compare(password, customer.senhaHash))) {
      return null;
    }

    return this.buildSession({
      sub: customer.id,
      subjectType: 'CUSTOMER',
      role: 'CUSTOMER',
      name: customer.nome,
      email: customer.email,
    });
  }

  private async tryRestaurantMember(
    email: string,
    password: string,
  ): Promise<AuthSession | null> {
    const member = await this.prisma.restaurantMember.findUnique({
      where: { email },
      include: { restaurante: true },
    });
    if (
      !member ||
      !member.ativo ||
      !(await bcrypt.compare(password, member.senhaHash))
    ) {
      return null;
    }

    return this.buildSession(this.memberToUser(member));
  }

  private async tryCourier(
    email: string,
    password: string,
  ): Promise<AuthSession | null> {
    const courier = await this.prisma.courier.findUnique({ where: { email } });
    if (
      !courier ||
      courier.statusCadastro === 'SUSPENDED' ||
      !(await bcrypt.compare(password, courier.senhaHash))
    ) {
      return null;
    }

    return this.buildSession({
      sub: courier.id,
      subjectType: 'COURIER',
      role: 'COURIER',
      name: courier.nome,
      email: courier.email,
      courierId: courier.id,
    });
  }

  private memberToUser(member: {
    id: string;
    nome: string;
    email: string;
    papel: 'OWNER' | 'MANAGER' | 'STAFF';
    restauranteId: string;
    restaurante: { statusConta: string };
  }): AuthUser {
    return {
      sub: member.id,
      subjectType: 'RESTAURANT',
      role: 'RESTAURANT',
      name: member.nome,
      email: member.email,
      restaurantId: member.restauranteId,
      memberRole: member.papel,
    };
  }

  private async buildSession(user: AuthUser): Promise<AuthSession> {
    const access = await this.signAccessToken(user);
    const refreshToken = randomToken();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.config.refreshTokenTtlDays);

    await this.prisma.refreshToken.create({
      data: {
        subjectType: user.subjectType,
        subjectId: user.sub,
        tokenHash: sha256(refreshToken),
        expiraEm: expiresAt,
      },
    });

    return {
      ...access,
      refreshToken,
      user: {
        id: user.sub,
        name: user.name,
        email: user.email,
        role: user.role,
        restaurantId: user.restaurantId,
        courierId: user.courierId,
      },
    };
  }

  private async signAccessToken(
    user: AuthUser,
  ): Promise<Pick<AuthTokens, 'accessToken' | 'expiresIn' | 'tokenType'>> {
    const accessToken = await this.jwt.signAsync(user);
    return {
      accessToken,
      expiresIn: this.config.jwtExpiresIn,
      tokenType: 'Bearer',
    };
  }

  private async loadSubject(
    subjectType: SubjectType,
    subjectId: string,
  ): Promise<AuthUser | null> {
    switch (subjectType) {
      case 'CUSTOMER': {
        const customer = await this.prisma.customer.findUnique({
          where: { id: subjectId },
        });
        return customer
          ? {
              sub: customer.id,
              subjectType: 'CUSTOMER',
              role: 'CUSTOMER',
              name: customer.nome,
              email: customer.email,
            }
          : null;
      }
      case 'COURIER': {
        const courier = await this.prisma.courier.findUnique({
          where: { id: subjectId },
        });
        return courier && courier.statusCadastro !== 'SUSPENDED'
          ? {
              sub: courier.id,
              subjectType: 'COURIER',
              role: 'COURIER',
              name: courier.nome,
              email: courier.email,
              courierId: courier.id,
            }
          : null;
      }
      case 'RESTAURANT': {
        const member = await this.prisma.restaurantMember.findUnique({
          where: { id: subjectId },
          include: { restaurante: true },
        });
        return member && member.ativo ? this.memberToUser(member) : null;
      }
      default:
        return null;
    }
  }

  /** Usado pelo módulo de restaurantes ao criar a conta do proprietário. */
  async createOwnerMember(input: {
    restaurantId: string;
    name: string;
    email: string;
    password: string;
  }): Promise<{ id: string }> {
    return this.prisma.restaurantMember.create({
      data: {
        restauranteId: input.restaurantId,
        nome: input.name,
        email: input.email.toLowerCase(),
        senhaHash: await this.hashPassword(input.password),
        papel: 'OWNER',
      },
      select: { id: true },
    });
  }

  async issueForSubject(user: AuthUser): Promise<AuthSession> {
    return this.buildSession(user);
  }
}
