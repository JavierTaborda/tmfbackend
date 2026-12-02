import { Inject, Injectable, CanActivate, ExecutionContext, UnauthorizedException } from "@nestjs/common";
import { AuthUser, BuyerRole, RequestWithUser } from "./auth.types.js";
import { Observable } from "rxjs";
import { JwtService } from "@nestjs/jwt";
import { request } from "https";

const BUYER_ROLES: BuyerRole[] = [
    'NIVEL_2_MINORISTA',
    'NIVEL_1_MAYORISTA',
    'NIVEL_0_FABRICANTE',
];

@Injectable()
export class JwtAuthGuard implements CanActivate {
    constructor(private readonly jwtService: JwtService) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const reuest = context.switchToHttp().getRequest<RequestWithUser>();

        const autho = reuest.headers.authorization;
        if (!autho?.startsWith('Bearer ')) {
            throw new Error('Token required');
        }

        const token = autho.substring(7).trim();
        if (!token) throw new Error('Token is empty');

        // Obtener el role para cumplir con 1. Muro de Privacidad Multinivel
        try {
            const payload = await this.jwtService.verifyAsync(token);
            if (
                typeof payload.sub !== 'string' ||
                payload.sub.length === 0 ||
                !BUYER_ROLES.includes(payload.role)
            ) {
                throw new UnauthorizedException('Invalid user');
            }
            const user: AuthUser = {
                id: payload.sub,
                role: payload.role,
            };

            reuest.user = user;

            return true;

        } catch {
            throw new Error('Invalid token');
        }

    }

}