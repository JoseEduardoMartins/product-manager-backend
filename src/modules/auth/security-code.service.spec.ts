import { Test, TestingModule } from '@nestjs/testing';
import { MailService } from '../mail/mail.service';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import {
  CODE_TTL_MS,
  MAX_CODE_ATTEMPTS,
  RESEND_COOLDOWN_MS,
  SecurityCodeService,
  generateSecurityCode,
} from './security-code.service';

const now = new Date('2026-12-22T12:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms);

describe('generateSecurityCode', () => {
  it('6 dígitos de 1 a 9', () => {
    for (let i = 0; i < 50; i++)
      expect(generateSecurityCode()).toMatch(/^[1-9]{6}$/);
  });
});

describe('SecurityCodeService', () => {
  let service: SecurityCodeService;
  let usersService: { update: jest.Mock; consumeCodeAttempt: jest.Mock };
  let mailService: { sendMail: jest.Mock };

  const user = new User({ id: 1, name: 'Ana', email: 'ana@email.com' });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecurityCodeService,
        {
          provide: UsersService,
          useValue: {
            update: jest.fn().mockResolvedValue(undefined),
            consumeCodeAttempt: jest.fn().mockResolvedValue(true),
          },
        },
        {
          provide: MailService,
          useValue: { sendMail: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compile();

    service = module.get(SecurityCodeService);
    usersService = module.get(UsersService);
    mailService = module.get(MailService);
  });

  describe('issue', () => {
    it.each([
      ['welcome', './welcome'],
      ['confirm', './confirm-code'],
      ['reset', './password-reset'],
    ] as const)(
      '%s: grava um código novo e manda pelo template certo',
      async (purpose, template) => {
        await service.issue(user, purpose, now);

        const [[id, data]] = usersService.update.mock.calls;
        expect(id).toBe(1);
        expect(data).toEqual({
          security_code: expect.stringMatching(/^[1-9]{6}$/),
          security_code_sent_at: now,
          security_code_attempts: 0,
        });
        expect(mailService.sendMail).toHaveBeenCalledWith(
          expect.objectContaining({
            to: 'ana@email.com',
            template,
            context: { name: 'Ana', security_code: data.security_code },
          }),
        );
      },
    );

    it('falha no SMTP não derruba a requisição', async () => {
      mailService.sendMail.mockRejectedValueOnce(new Error('smtp down'));
      await expect(service.issue(user, 'reset', now)).resolves.toBeUndefined();
    });
  });

  describe('canResend', () => {
    it('sem envio anterior: pode', () => {
      expect(service.canResend(new User({}), now)).toBe(true);
    });

    it('dentro do intervalo: não pode; depois: pode', () => {
      expect(
        service.canResend(
          new User({ security_code_sent_at: ago(RESEND_COOLDOWN_MS - 1000) }),
          now,
        ),
      ).toBe(false);
      expect(
        service.canResend(
          new User({ security_code_sent_at: ago(RESEND_COOLDOWN_MS) }),
          now,
        ),
      ).toBe(true);
    });
  });

  describe('verify', () => {
    const withCode = (sentAgo: number | null) =>
      new User({
        id: 1,
        security_code: '123456',
        security_code_sent_at: sentAgo === null ? null : ago(sentAgo),
      });

    it('código certo e dentro do prazo: true (e gasta uma tentativa)', async () => {
      expect(await service.verify(withCode(1000), '123456', now)).toBe(true);
      expect(usersService.consumeCodeAttempt).toHaveBeenCalledWith(
        1,
        MAX_CODE_ATTEMPTS,
      );
    });

    it('código errado: false e gasta uma tentativa', async () => {
      expect(await service.verify(withCode(1000), '654321', now)).toBe(false);
      expect(usersService.consumeCodeAttempt).toHaveBeenCalled();
    });

    it('tentativas esgotadas: false mesmo com o código certo', async () => {
      usersService.consumeCodeAttempt.mockResolvedValueOnce(false);
      expect(await service.verify(withCode(1000), '123456', now)).toBe(false);
    });

    it('código vencido: false sem gastar tentativa', async () => {
      expect(
        await service.verify(withCode(CODE_TTL_MS + 1), '123456', now),
      ).toBe(false);
      expect(usersService.consumeCodeAttempt).not.toHaveBeenCalled();
    });

    it('sem código: false', async () => {
      expect(await service.verify(new User({ id: 1 }), '123456', now)).toBe(
        false,
      );
      expect(usersService.consumeCodeAttempt).not.toHaveBeenCalled();
    });

    it('código antigo sem data de envio continua valendo', async () => {
      expect(await service.verify(withCode(null), '123456', now)).toBe(true);
    });
  });
});
