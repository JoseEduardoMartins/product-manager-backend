import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  NotFoundException,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { CookieOptions, Request, Response } from 'express';
import { generateRandomText } from '../../common/helpers/string';
import { domainFormatter } from '../../common/helpers/domain-formater';
import { isBcryptHash, verifyPassword } from '../../common/helpers/crypto';
import { AddressService } from '../address/address.service';
import { MailService } from '../mail/mail.service';
import { OwnScope } from '../../common/access/own-scope.decorator';
import { UsersService } from '../users/users.service';
import { User } from '../users/entities/user.entity';
import { ConfirmAuthDto } from './dto/confirm-auth.dto';
import { LoginAuthDto } from './dto/login-auth.dto';
import { RegisterAuthDto } from './dto/register-auth.dto';

const INVALID_CREDENTIALS = 'Invalid email or password';

/** Remove do usuário tudo que não deve sair pela API. */
const toPublicUser = (user: User) => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { password, security_code, is_deleted, deleted_at, ...rest } = user;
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
@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private jwtService: JwtService,
    private mailService: MailService,
    private usersService: UsersService,
    private addressService: AddressService,
  ) {}

  @ApiOperation({ description: 'Autenticar usuario.', tags: ['Auth'] })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async signIn(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body() loginAuthDto: LoginAuthDto,
  ) {
    const { email, password } = loginAuthDto;

    const user = await this.usersService.findByEmailWithSecrets(email);

    if (!user || !(await verifyPassword(password, user.password)))
      throw new UnauthorizedException([INVALID_CREDENTIALS]);

    if (user.is_deleted)
      throw new UnauthorizedException(['User is deleted, check your email']);

    if (!user.is_active)
      throw new UnauthorizedException(['User is not active, check your email']);

    if (!user.is_verified)
      throw new UnauthorizedException([
        'User is not verified, check your email',
      ]);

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
  @Get('me')
  async me(@Req() request: Request) {
    const user = await this.usersService.findOne(request.user.id);

    if (!user || user.is_deleted || !user.is_active)
      throw new NotFoundException('User not found');

    return toPublicUser(user);
  }

  @ApiOperation({ description: 'Registrar usuario.', tags: ['Auth'] })
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() registerAuthDto: RegisterAuthDto) {
    const { address, ...user } = registerAuthDto;

    const responseAddress = address
      ? await this.addressService.create(address)
      : { id: undefined };

    const security_code = generateRandomText(6, '123456789');

    const response = await this.usersService.create({
      ...user,
      security_code,
      address_id: responseAddress.id,
    });

    // Falha no SMTP não deve derrubar o cadastro (nem virar unhandled rejection).
    Promise.resolve(
      this.mailService.sendMail({
        to: user.email,
        subject: 'Bem-vindo! Confirme o seu e-mail',
        template: './welcome',
        context: { name: user.name, security_code },
      }),
    ).catch((error) =>
      this.logger.error(`Falha ao enviar e-mail de boas-vindas: ${error}`),
    );

    return response;
  }

  @ApiOperation({ description: 'Confirmar email de usuario.', tags: ['Auth'] })
  @Post('confirm')
  @HttpCode(HttpStatus.NO_CONTENT)
  async confirm(@Body() confirmAuthDto: ConfirmAuthDto) {
    const { email, security_code } = confirmAuthDto;

    const user = await this.usersService.findByEmailWithSecrets(email);

    if (!user || !user.security_code || user.security_code !== security_code)
      throw new UnauthorizedException('Invalid email or code');

    await this.usersService.update(user.id, {
      is_verified: true,
      security_code: null,
    });
  }
}
