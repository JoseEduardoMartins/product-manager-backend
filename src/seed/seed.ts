import { NestFactory } from '@nestjs/core';
import { SeedModule } from './seed.module';
import { SeedService } from './seed.service';

/** `npm run seed`: features de todas as rotas, perfis admin/cliente e o usuário admin. */
async function seed() {
  const app = await NestFactory.createApplicationContext(SeedModule);
  try {
    await app.get(SeedService).run();
  } finally {
    await app.close();
  }
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
