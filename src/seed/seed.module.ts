import { Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { AppModule } from '../app.module';
import { SeedService } from './seed.service';

@Module({
  imports: [AppModule, DiscoveryModule],
  providers: [SeedService],
})
export class SeedModule {}
