import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async signup(dto: SignupDto) {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new ConflictException('An account with that email already exists');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    try {
      const newUser = await this.prisma.user.create({
        data: {
          email: dto.email,
          name: dto.name,
          password: hashedPassword,
        },
      });

      const token = this.signToken(newUser.id, newUser.email);

      return { accessToken: token };
    } catch (error) {
      // Two concurrent signups with the same email can both pass the
      // check above; the loser hits the unique constraint (P2002) and
      // should get the same 409 instead of a 500.
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: unknown }).code === 'P2002'
      ) {
        throw new ConflictException(
          'An account with that email already exists',
        );
      }
      throw error;
    }
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    // Compare against a dummy hash when the email is unknown, so the
    // response takes about as long as a wrong-password attempt and
    // timing does not reveal whether an account exists. The dummy is
    // a bcrypt hash of a random throwaway string, not a credential.
    const passwordHash =
      user?.password ??
      '$2b$10$rCMGdNOIXl0DmGzHndKC6eznoRNMyfOoTcSmp5TqF4XPIIX2L7LsK';
    const passwordMatch = await bcrypt.compare(dto.password, passwordHash);

    if (!user || !passwordMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const token = this.signToken(user.id, user.email);

    return { accessToken: token };
  }

  async getProfile(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      // Never expose the password hash to clients.
      select: { id: true, email: true, name: true, createdAt: true },
    });

    // A still-valid token can outlive its account (e.g. after deletion).
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return user;
  }

  async updateProfile(userId: number, dto: UpdateProfileDto) {
    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data: { name: dto.name },
        // Same shape as getProfile: never expose the password hash.
        select: { id: true, email: true, name: true, createdAt: true },
      });
    } catch (error) {
      // A still-valid token can outlive its account; Prisma reports
      // the missing row as P2025, which is a 401 here, not a 500.
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: unknown }).code === 'P2025'
      ) {
        throw new UnauthorizedException('Invalid credentials');
      }
      throw error;
    }
  }

  private signToken(userId: number, email: string) {
    return this.jwtService.sign({ sub: userId, email });
  }
}
