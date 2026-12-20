import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { EmailService } from '../email/email.service';
import { createHash, randomBytes } from 'node:crypto';
import { DataSource, QueryFailedError } from 'typeorm';
import * as argon2 from 'argon2';

import { UsersService } from '../users/users.service';
import { User, UserStatus } from '../users/entities/user.entity';

import { RegisterDto } from './dto/register.dto';
import { EmailVerificationToken } from './entities/email-verification-token.entity';

const EMAIL_VERIFICATION_TOKEN_EXPIRY_MINUTES = 30;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly dataSource: DataSource,
    private readonly emailService: EmailService,
  ) {}

  async register(input: RegisterDto) {
    const email = input.email.trim().toLowerCase();

    const existingUser = await this.usersService.findByEmail(email);

    if (existingUser) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
    });

    // Generate the raw token before starting the transaction.
    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);

    const expiresAt = new Date(
      Date.now() + EMAIL_VERIFICATION_TOKEN_EXPIRY_MINUTES * 60 * 1000,
    );

    let user: User;

    try {
      user = await this.dataSource.transaction(async (manager) => {
        const usersRepository = manager.getRepository(User);

        const tokensRepository = manager.getRepository(EmailVerificationToken);

        const newUser = usersRepository.create({
          email,
          passwordHash,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          status: UserStatus.PENDING_VERIFICATION,
          emailVerifiedAt: null,
          lastLoginAt: null,
        });

        const savedUser = await usersRepository.save(newUser);

        const verificationToken = tokensRepository.create({
          userId: savedUser.id,
          tokenHash,
          expiresAt,
          usedAt: null,
        });

        await tokensRepository.save(verificationToken);

        return savedUser;
      });
    } catch (error) {
      const driverError = (
        error instanceof QueryFailedError ? error.driverError : null
      ) as {
        code?: string;
        constraint?: string;
      } | null;

      if (
        driverError?.code === '23505' &&
        driverError.constraint === 'uq_users_email'
      ) {
        throw new ConflictException(
          'An account with this email already exists.',
        );
      }

      throw error;
    }

    // Send the email only after the database transaction commits.
    try {
      await this.emailService.sendVerificationEmail(user.email, rawToken);
    } catch {
      // The user and token are already saved.
      // Do not expose the raw token or email delivery details in the logs.
      this.logger.error('Failed to send email verification message.');
    }

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      status: user.status,
      createdAt: user.createdAt,
      verificationRequired: true,
    };
  }

  async verifyEmail(token: string) {
    const tokenHash = this.hashToken(token);

    return this.dataSource.transaction(async (manager) => {
      const tokensRepository = manager.getRepository(EmailVerificationToken);

      const usersRepository = manager.getRepository(User);

      const verificationToken = await tokensRepository.findOne({
        where: { tokenHash },
        lock: { mode: 'pessimistic_write' },
      });

      if (!verificationToken) {
        throw new BadRequestException('Invalid or expired verification token.');
      }

      if (
        verificationToken.usedAt ||
        verificationToken.expiresAt <= new Date()
      ) {
        throw new BadRequestException('Invalid or expired verification token.');
      }

      const user = await usersRepository.findOne({
        where: { id: verificationToken.userId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!user || user.status !== UserStatus.PENDING_VERIFICATION) {
        throw new BadRequestException('This account cannot be verified.');
      }

      const now = new Date();

      verificationToken.usedAt = now;
      user.status = UserStatus.ACTIVE;
      user.emailVerifiedAt = now;

      await tokensRepository.save(verificationToken);
      await usersRepository.save(user);

      return {
        message: 'Email verified successfully.',
      };
    });
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
