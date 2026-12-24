import {
  Body,
  Controller,
  INestApplication,
  Param,
  Patch,
  Post,
  ValidationPipe,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { IsString, useContainer } from 'class-validator';
import * as request from 'supertest';
import { EntityManager } from 'typeorm';
import { RequestContextInterceptor } from '../context/request-context';
import { Unique } from './is-unique.decorator';
import { UniqueConstraint } from './is-unique.validator';

class Thing {
  id: number;
  name: string;
}

class ThingDto {
  @IsString()
  @Unique(Thing, 'name')
  name: string;
}

@Controller('things')
class ThingsController {
  @Post()
  create(@Body() body: ThingDto) {
    return body;
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: ThingDto) {
    return { id, ...body };
  }
}

/** Nome já usado pelo registro `ownerId` (ou por ninguém). */
const usedBy = (ownerId: number | null, delayMs = 0) =>
  jest.fn(
    () =>
      new Promise((resolve) =>
        setTimeout(
          () => resolve(ownerId ? { id: ownerId, name: 'A' } : null),
          delayMs,
        ),
      ),
  );

describe('@Unique por HTTP (pipe + interceptor de verdade)', () => {
  let app: INestApplication;
  const entityManager = { findOne: usedBy(null) };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [ThingsController],
      providers: [
        UniqueConstraint,
        { provide: EntityManager, useValue: entityManager },
        { provide: APP_INTERCEPTOR, useClass: RequestContextInterceptor },
      ],
    }).compile();

    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    useContainer(app, { fallbackOnErrors: true });
    await app.init();
  });

  afterEach(() => app.close());

  const http = () => request(app.getHttpServer());

  it('editar sem mudar o nome: o próprio registro não é conflito', async () => {
    entityManager.findOne = usedBy(1);

    const response = await http().patch('/things/1').send({ name: 'A' });

    expect(response.status).toBe(200);
  });

  it('editar para um nome de outro registro: 400', async () => {
    entityManager.findOne = usedBy(2);

    const response = await http().patch('/things/1').send({ name: 'A' });

    expect(response.status).toBe(400);
    expect(response.body.message).toEqual(['A já está em uso.']);
  });

  it('criar com nome que já existe: 400 (no POST não há "próprio")', async () => {
    entityManager.findOne = usedBy(1);

    expect((await http().post('/things').send({ name: 'A' })).status).toBe(400);
  });

  it('nome livre passa em qualquer rota', async () => {
    entityManager.findOne = usedBy(null);

    expect((await http().post('/things').send({ name: 'A' })).status).toBe(201);
    expect((await http().patch('/things/1').send({ name: 'A' })).status).toBe(
      200,
    );
  });

  it('duas edições ao mesmo tempo não misturam o id da rota', async () => {
    // O banco demora: as duas validações ficam pendentes juntas.
    entityManager.findOne = usedBy(1, 30);

    const [own, other] = await Promise.all([
      http().patch('/things/1').send({ name: 'A' }),
      http().patch('/things/2').send({ name: 'A' }),
    ]);

    expect(own.status).toBe(200);
    expect(other.status).toBe(400);
  });
});
