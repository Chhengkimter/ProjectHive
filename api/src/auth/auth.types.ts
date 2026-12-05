export const AUTH_COOKIE_NAME = 'access_token';

export interface JwtPayload {
  sub: number;
  email: string;
  isAdmin: boolean;
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  isAdmin: boolean;
}

export interface RequestUser {
  id: number;
  email: string;
  isAdmin: boolean;
}
