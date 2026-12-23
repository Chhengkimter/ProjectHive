import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: {
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
    };
  };
  let jwtService: {
    signAsync: ReturnType<typeof vi.fn>;
    verifyAsync: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: vi.fn(),
        create: vi.fn(),
      },
    };
    jwtService = {
      signAsync: vi.fn().mockResolvedValue('signed-jwt-token'),
      verifyAsync: vi.fn(),
    };
    service = new AuthService(
      prisma as unknown as PrismaService,
      jwtService as unknown as JwtService,
    );
  });

  describe('register', () => {
    it('hashes the password and returns user + token', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockImplementation(async ({ data }) => ({
        id: 1,
        name: data.name,
        email: data.email,
        isAdmin: false,
      }));

      const result = await service.register({
        name: '  Alice  ',
        email: '  Alice@Example.com ',
        password: 'Password123!',
      });

      const createArg = prisma.user.create.mock.calls[0][0];
      expect(createArg.data.email).toBe('alice@example.com');
      expect(createArg.data.name).toBe('Alice');
      expect(createArg.data.password).not.toBe('Password123!');
      expect(await bcrypt.compare('Password123!', createArg.data.password)).toBe(true);
      expect(result.token).toBe('signed-jwt-token');
      expect(result.user.email).toBe('alice@example.com');
    });

    it('throws ConflictException when email already exists', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 1, email: 'alice@example.com' });

      await expect(
        service.register({
          name: 'Alice',
          email: 'alice@example.com',
          password: 'Password123!',
        }),
      ).rejects.toThrow(ConflictException);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('returns user and token for valid credentials', async () => {
      const hashedPassword = await bcrypt.hash('Password123!', 10);
      prisma.user.findUnique.mockResolvedValue({
        id: 2,
        name: 'Bob',
        email: 'bob@example.com',
        password: hashedPassword,
        isAdmin: false,
      });

      const result = await service.login({
        email: 'bob@example.com',
        password: 'Password123!',
      });

      expect(result.user).toEqual({
        id: 2,
        name: 'Bob',
        email: 'bob@example.com',
        isAdmin: false,
      });
      expect(result.token).toBe('signed-jwt-token');
    });

    it('throws UnauthorizedException for wrong password', async () => {
      const hashedPassword = await bcrypt.hash('Password123!', 10);
      prisma.user.findUnique.mockResolvedValue({
        id: 2,
        name: 'Bob',
        email: 'bob@example.com',
        password: hashedPassword,
        isAdmin: false,
      });

      await expect(
        service.login({
          email: 'bob@example.com',
          password: 'WrongPassword!',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException for unknown email', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({
          email: 'nobody@example.com',
          password: 'Password123!',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('verifyToken', () => {
    it('throws UnauthorizedException when token is invalid', async () => {
      jwtService.verifyAsync.mockRejectedValue(new Error('invalid'));

      await expect(service.verifyToken('bad-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
