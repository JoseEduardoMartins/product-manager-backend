import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { useContainer } from 'class-validator';
import * as cookieParser from 'cookie-parser';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: true,
  });
  const config = app.get(ConfigService);

  // Atrás de proxy o IP do cliente vem no X-Forwarded-For: sem isto o limite
  // por IP do login contaria todo mundo como o IP do proxy.
  const trustProxy = config.get('app.trustProxy');
  if (trustProxy !== false) app.set('trust proxy', trustProxy);

  // Cookie httpOnly do token exige origin explícito + credentials.
  app.enableCors({
    origin: config.get<string>('app.frontendUrl').split(','),
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
    }),
  );

  app.use(cookieParser());

  useContainer(app.select(AppModule), { fallbackOnErrors: true });

  const options = new DocumentBuilder()
    .setTitle('Product manager API')
    .setDescription('Product manager API')
    .setVersion('1.0')
    .addApiKey(
      {
        type: 'apiKey',
        name: 'token',
        description: 'Token de acesso para as funcionalidades da API.',
        in: 'header',
      },
      'token',
    )
    .build();

  const document = SwaggerModule.createDocument(app, options);
  SwaggerModule.setup('api', app, document);

  await app.listen(config.get<number>('app.port'));
}
bootstrap();
