
//Types para implementar auth y roles en el backend,  que seran implementados por los guards
export type BuyerRole =  'NIVEL_2_MINORISTA' | 'NIVEL_1_MAYORISTA' | 'NIVEL_0_FABRICANTE'

export type UserRole = BuyerRole | 'GUEST'

export interface AuthUser {
  id: string
  role: UserRole
}

export interface JwtPayload {
  sub: string
  role: BuyerRole
}


export interface RequestWithUser {
 headers: { authorization?: string }
 user?: AuthUser
}