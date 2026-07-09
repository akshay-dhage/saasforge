import { Module } from '@nestjs/common';
import { FunctionsController, FunctionsAutoApiController } from './functions.controller';
import { FunctionsService } from './functions.service';
import { ProjectsModule } from '../projects/projects.module';
import { ApiKeysModule } from '../api-keys/api-keys.module';
import { UsageModule } from '../usage/usage.module';

@Module({
  imports: [ProjectsModule, ApiKeysModule, UsageModule],
  controllers: [FunctionsController, FunctionsAutoApiController],
  providers: [FunctionsService],
  exports: [FunctionsService],
})
export class FunctionsModule {}
