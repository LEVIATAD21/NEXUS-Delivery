import { SubjectType } from '@prisma/client';

export type AuthRole = 'CUSTOMER' | 'RESTAURANT' | 'COURIER' | 'ADMIN';

export interface AuthUser {
  sub: string;
  subjectType: SubjectType;
  role: AuthRole;
  name: string;
  email: string;
  restaurantId?: string;
  courierId?: string;
  memberRole?: 'OWNER' | 'MANAGER' | 'STAFF';
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
    requestId?: string;
    rawBody?: Buffer;
  }
}
