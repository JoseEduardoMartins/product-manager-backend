import { Injectable, Logger } from '@nestjs/common';
import { randomInt } from 'crypto';
import { MailService } from '../mail/mail.service';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';

/** Validade de um código enviado por e-mail. */
export const CODE_TTL_MS = 30 * 60 * 1000;
/** Intervalo mínimo entre dois envios para o mesmo e-mail. */
export const RESEND_COOLDOWN_MS = 60 * 1000;
/** Tentativas por código: depois disso só um código novo resolve. */
export const MAX_CODE_ATTEMPTS = 5;

/** Campos para invalidar o código depois de usado. */
export const CLEARED_CODE = {
  security_code: null,
  security_code_sent_at: null,
  security_code_attempts: 0,
};

const CODE_DIGITS = '123456789';

export const generateSecurityCode = (): string =>
  Array.from(
    { length: 6 },
    () => CODE_DIGITS[randomInt(CODE_DIGITS.length)],
  ).join('');

export type CodePurpose = 'welcome' | 'confirm' | 'reset';

const MAILS: Record<CodePurpose, { subject: string; template: string }> = {
  welcome: {
    subject: 'Bem-vindo! Confirme o seu e-mail',
    template: './welcome',
  },
  confirm: { subject: 'Seu código de confirmação', template: './confirm-code' },
  reset: { subject: 'Redefinição de senha', template: './password-reset' },
};

type CodeOwner = Pick<User, 'id' | 'name' | 'email'>;
type CodeState = Pick<User, 'id' | 'security_code' | 'security_code_sent_at'>;

/** Códigos de 6 dígitos da confirmação de e-mail e da redefinição de senha. */
@Injectable()
export class SecurityCodeService {
  private readonly logger = new Logger(SecurityCodeService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly mailService: MailService,
  ) {}

  /** Gera um código novo (o anterior deixa de valer) e manda por e-mail. */
  async issue(
    user: CodeOwner,
    purpose: CodePurpose,
    now = new Date(),
  ): Promise<void> {
    const security_code = generateSecurityCode();

    await this.usersService.update(user.id, {
      security_code,
      security_code_sent_at: now,
      security_code_attempts: 0,
    });

    // Falha no SMTP não deve derrubar a requisição (nem virar unhandled rejection).
    try {
      await this.mailService.sendMail({
        to: user.email,
        ...MAILS[purpose],
        context: { name: user.name, security_code },
      });
    } catch (error) {
      this.logger.error(`Falha ao enviar o e-mail "${purpose}": ${error}`);
    }
  }

  canResend(
    { security_code_sent_at }: Pick<User, 'security_code_sent_at'>,
    now = new Date(),
  ): boolean {
    if (!security_code_sent_at) return true;
    return (
      now.getTime() - new Date(security_code_sent_at).getTime() >=
      RESEND_COOLDOWN_MS
    );
  }

  /** Confere o código; cada conferência (certa ou errada) gasta uma tentativa. */
  async verify(
    user: CodeState,
    code: string,
    now = new Date(),
  ): Promise<boolean> {
    if (!user.security_code) return false;

    // Sem data de envio: código gerado antes da validade existir, ainda vale.
    if (
      user.security_code_sent_at &&
      now.getTime() - new Date(user.security_code_sent_at).getTime() >
        CODE_TTL_MS
    )
      return false;

    if (
      !(await this.usersService.consumeCodeAttempt(user.id, MAX_CODE_ATTEMPTS))
    )
      return false;

    return user.security_code === code;
  }
}
