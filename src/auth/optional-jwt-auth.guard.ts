
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import { isBuyerRole } from './auth.types.js';
import type {
  AuthUser,
  JwtPayload,
  RequestWithUser,
} from './auth.types.js';

@Injectable()
export class OptionalJwtAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<RequestWithUser>();

    const authorization = request.headers.authorization;

    // Sin token, el visitante es GUEST. para ver catalogo
    if (!authorization) {
      request.user = {
        id: 'guest',
        role: 'GUEST',
      };

      return true;
    }

    if (!authorization.startsWith('Bearer ')) {
      throw new UnauthorizedException('Formato de token inválido');
    }

    const token = authorization.substring(7).trim();

    if (!token) {
      throw new UnauthorizedException('Token JWT vacío');
    }

    try {
      const payload =
        await this.jwtService.verifyAsync<JwtPayload>(token);

      if (
        typeof payload.sub !== 'string' ||
        payload.sub.length === 0 ||
        !isBuyerRole(payload.role)
      ) {
        throw new UnauthorizedException('Datos de usuario inválidos');
      }

      const user: AuthUser = {
        id: payload.sub,
        role: payload.role,
      };

      request.user = user;

      return true;
    } catch {
      throw new UnauthorizedException('Token JWT inválido o expirado');
    }
  }
}
