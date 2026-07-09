import { Module } from '@nestjs/common';
import { DatabaseController, AutoApiController } from './database.controller';
import { DatabaseService } from './database.service';
import { ApiKeyGuard } from './guards/api-key.guard';
import { ProjectsModule } from '../projects/projects.module';
import { ApiKeysModule } from '../api-keys/api-keys.module';
import { UsageModule } from '../usage/usage.module';
import { FunctionsModule } from '../functions/functions.module';

@Module({
  imports: [ProjectsModule, ApiKeysModule, UsageModule, FunctionsModule],
  controllers: [DatabaseController, AutoApiController],
  providers: [DatabaseService, ApiKeyGuard],
  exports: [DatabaseService],
})
export class DatabaseModule {}
