//Types para implementar auth y roles en el backend,  que seran implementados por los guards
export const BUYER_ROLES = [
  'NIVEL_2_MINORISTA',
  'NIVEL_1_MAYORISTA',
  'NIVEL_0_FABRICANTE',
] as const;

export type BuyerRole = (typeof BUYER_ROLES)[number];

export function isBuyerRole(role: unknown): role is BuyerRole {
  return BUYER_ROLES.some((buyerRole) => buyerRole === role);
}

export type UserRole = BuyerRole | 'GUEST';

export interface AuthUser {
  id: string;
  role: UserRole;
}

export interface JwtPayload {
  sub: string;
  role: BuyerRole;
}

export interface RequestWithUser {
  headers: { authorization?: string };
  user?: AuthUser;
}
