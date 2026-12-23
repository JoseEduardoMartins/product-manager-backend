import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  NotFoundException,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { SkipThrottle, ThrottlerGuard } from '@nestjs/throttler';
import { JwtService } from '@nestjs/jwt';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { CookieOptions, Request, Response } from 'express';
import { domainFormatter } from '../../common/helpers/domain-formater';
import { isBcryptHash, verifyPassword } from '../../common/helpers/crypto';
import { AddressService } from '../address/address.service';
import { OwnScope } from '../../common/access/own-scope.decorator';
import { UsersService } from '../users/users.service';
import { User } from '../users/entities/user.entity';
import { ConfirmAuthDto } from './dto/confirm-auth.dto';
import { LoginAuthDto } from './dto/login-auth.dto';
import { RegisterAuthDto } from './dto/register-auth.dto';
import { EmailAuthDto } from './dto/email-auth.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { CLEARED_CODE, SecurityCodeService } from './security-code.service';
import { AUTH_LIMITS, AuthThrottle } from './auth-throttle';
import {
  ACCOUNT_LOCKED,
  CLEARED_LOGIN_LOCK,
  LOGIN_LOCK_MS,
  MAX_LOGIN_ATTEMPTS,
  lockSecondsLeft,
} from './login-lock';

const INVALID_CREDENTIALS = 'Invalid email or password';
const INVALID_CODE = 'Invalid email or code';

const canSignIn = (user?: User | null): boolean =>
  !!user && user.is_verified && user.is_active && !user.is_deleted;

/** Campos do usuário que nunca saem pela API. */
const PRIVATE_FIELDS = [
  'password',
  'security_code',
  'security_code_sent_at',
  'security_code_attempts',
  'failed_login_attempts',
  'locked_until',
  'is_deleted',
  'deleted_at',
] as const;

const toPublicUser = (
  user: User,
): Omit<User, (typeof PRIVATE_FIELDS)[number]> => {
  const rest = { ...user };
  PRIVATE_FIELDS.forEach((field) => delete rest[field]);
  return rest;
};

const cookieOptions = (request: Request): CookieOptions => {
  const domain = domainFormatter(request.get('origin'));
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: !!domain,
    ...(domain && { domain }),
  };
};

@ApiTags('Auth')
@UseGuards(ThrottlerGuard)
@Controller('auth')
export class AuthController {
  constructor(
    private jwtService: JwtService,
    private securityCodes: SecurityCodeService,
    private usersService: UsersService,
    private addressService: AddressService,
  ) {}

  @ApiOperation({ description: 'Autenticar usuario.', tags: ['Auth'] })
  @AuthThrottle(AUTH_LIMITS.login)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async signIn(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body() loginAuthDto: LoginAuthDto,
  ) {
    const { email, password } = loginAuthDto;

    const user = await this.usersService.findByEmailWithSecrets(email);

    // Bloqueada: recusa antes de conferir a senha, senão o bloqueio não protege.
    const secondsLeft = lockSecondsLeft(user?.locked_until);
    if (secondsLeft) {
      response.setHeader('Retry-After', secondsLeft);
      throw new HttpException(
        {
          message: [ACCOUNT_LOCKED],
          error: 'Too Many Requests',
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          retry_after: secondsLeft,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    if (!user || !(await verifyPassword(password, user.password))) {
      if (user)
        await this.usersService.registerFailedLogin(
          user.id,
          MAX_LOGIN_ATTEMPTS,
          new Date(Date.now() + LOGIN_LOCK_MS),
        );
      throw new UnauthorizedException([INVALID_CREDENTIALS]);
    }

    if (user.is_deleted)
      throw new UnauthorizedException(['User is deleted, check your email']);

    if (!user.is_active)
      throw new UnauthorizedException(['User is not active, check your email']);

    if (!user.is_verified)
      throw new UnauthorizedException([
        'User is not verified, check your email',
      ]);

    if (user.failed_login_attempts || user.locked_until)
      await this.usersService.update(user.id, CLEARED_LOGIN_LOCK);

    // Conta criada no formato antigo (md5): migra para bcrypt no primeiro login.
    if (!isBcryptHash(user.password))
      await this.usersService.update(user.id, {
        password: password,
      });

    const token = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
    });

    response.cookie('token', token, cookieOptions(request));

    return { token, user: toPublicUser(user) };
  }

  @ApiOperation({ description: 'Encerrar a sessão.', tags: ['Auth'] })
  @SkipThrottle()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.clearCookie('token', cookieOptions(request));
  }

  @ApiOperation({ description: 'Usuario autenticado.', tags: ['Auth'] })
  @ApiSecurity('token')
  @OwnScope()
  @SkipThrottle()
  @Get('me')
  async me(@Req() request: Request) {
    const user = await this.usersService.findOne(request.user.id);

    if (!user || user.is_deleted || !user.is_active)
      throw new NotFoundException('User not found');

    return toPublicUser(user);
  }

  @ApiOperation({ description: 'Registrar usuario.', tags: ['Auth'] })
  @AuthThrottle(AUTH_LIMITS.register)
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() registerAuthDto: RegisterAuthDto) {
    const { address, ...user } = registerAuthDto;

    const responseAddress = address
      ? await this.addressService.create(address)
      : { id: undefined };

    const response = await this.usersService.create({
      ...user,
      address_id: responseAddress.id,
    });

    await this.securityCodes.issue(
      { id: response.id, name: user.name, email: user.email },
      'welcome',
    );

    return response;
  }

  @ApiOperation({ description: 'Confirmar email de usuario.', tags: ['Auth'] })
  @AuthThrottle(AUTH_LIMITS.code)
  @Post('confirm')
  @HttpCode(HttpStatus.NO_CONTENT)
  async confirm(@Body() confirmAuthDto: ConfirmAuthDto) {
    const { email, security_code } = confirmAuthDto;

    const user = await this.usersService.findByEmailWithSecrets(email);

    if (!user || !(await this.securityCodes.verify(user, security_code)))
      throw new UnauthorizedException(INVALID_CODE);

    await this.usersService.update(user.id, {
      is_verified: true,
      ...CLEARED_CODE,
    });
  }

  @ApiOperation({
    description:
      'Reenvia o código de confirmação. Responde 204 mesmo se o e-mail não existir.',
    tags: ['Auth'],
  })
  @AuthThrottle(AUTH_LIMITS.send)
  @Post('resend-code')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resendCode(@Body() { email }: EmailAuthDto) {
    const user = await this.usersService.findByEmailWithSecrets(email);

    // Mesma resposta em todos os casos: não revela quais e-mails têm conta.
    if (
      !user ||
      user.is_verified ||
      user.is_deleted ||
      !this.securityCodes.canResend(user)
    )
      return;

    await this.securityCodes.issue(user, 'confirm');
  }

  @ApiOperation({
    description:
      'Envia o código para redefinir a senha. Responde 204 mesmo se o e-mail não existir.',
    tags: ['Auth'],
  })
  @AuthThrottle(AUTH_LIMITS.send)
  @Post('forgot-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async forgotPassword(@Body() { email }: EmailAuthDto) {
    const user = await this.usersService.findByEmailWithSecrets(email);

    // Mesma resposta em todos os casos: não revela quais e-mails têm conta.
    if (!canSignIn(user) || !this.securityCodes.canResend(user)) return;

    await this.securityCodes.issue(user, 'reset');
  }

  @ApiOperation({
    description: 'Define uma senha nova com o código recebido por e-mail.',
    tags: ['Auth'],
  })
  @AuthThrottle(AUTH_LIMITS.code)
  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetPassword(@Body() resetPasswordDto: ResetPasswordDto) {
    const { email, security_code, password } = resetPasswordDto;

    const user = await this.usersService.findByEmailWithSecrets(email);

    // Só conta confirmada: o código do cadastro não serve para trocar a senha.
    if (
      !canSignIn(user) ||
      !(await this.securityCodes.verify(user, security_code))
    )
      throw new UnauthorizedException(INVALID_CODE);

    // Senha nova também tira o bloqueio de login (o dono provou quem é).
    await this.usersService.update(user.id, {
      password,
      ...CLEARED_CODE,
      ...CLEARED_LOGIN_LOCK,
    });
  }
}
