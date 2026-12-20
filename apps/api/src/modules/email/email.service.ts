import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly transporter: Transporter;

  private readonly emailFrom: string;

  private readonly appUrl: string;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.getOrThrow<string>('EMAIL_HOST');
    const port = this.configService.getOrThrow<number>('EMAIL_PORT');
    const secure = this.configService.getOrThrow<boolean>('EMAIL_SECURE');

    const user = this.configService.get<string>('EMAIL_USER');
    const password = this.configService.get<string>('EMAIL_PASSWORD');

    this.emailFrom = this.configService.getOrThrow<string>('EMAIL_FROM');

    this.appUrl = this.configService.getOrThrow<string>('APP_URL');

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      ...(user && password
        ? {
            auth: {
              user,
              pass: password,
            },
          }
        : {}),
    });
  }

  async sendVerificationEmail(email: string, token: string): Promise<void> {
    const verificationUrl = new URL('/verify-email', this.appUrl);
    verificationUrl.searchParams.set('token', token);

    await this.transporter.sendMail({
      from: this.emailFrom,
      to: email,
      subject: 'Verify your Workspace account',

      text: [
        'Welcome to Workspace!',
        '',
        'Please verify your email address using the link below:',
        verificationUrl.toString(),
        '',
        'This link expires in 30 minutes.',
      ].join('\n'),

      html: `
        <h2>Welcome to Workspace!</h2>

        <p>
          Please verify your email address by clicking the link below.
        </p>

        <p>
          <a href="${verificationUrl.toString()}">
            Verify my email
          </a>
        </p>

        <p>This link expires in 30 minutes.</p>

        <p>If you did not create this account, you can ignore this email.</p>
      `,
    });
  }
}
