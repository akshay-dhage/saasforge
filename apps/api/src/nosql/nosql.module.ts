import { Module } from '@nestjs/common';
import { NosqlController, NosqlAutoApiController } from './nosql.controller';
import { NosqlService } from './nosql.service';
import { ProjectsModule } from '../projects/projects.module';
import { ApiKeysModule } from '../api-keys/api-keys.module';
import { UsageModule } from '../usage/usage.module';

@Module({
  imports: [ProjectsModule, ApiKeysModule, UsageModule],
  controllers: [NosqlController, NosqlAutoApiController],
  providers: [NosqlService],
  exports: [NosqlService],
})
export class NosqlModule {}
