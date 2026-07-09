import { Module } from '@nestjs/common';
import { TemplatesController } from './templates.controller';
import { TemplatesService } from './templates.service';
import { ProjectsModule } from '../projects/projects.module';
import { DatabaseModule } from '../database/database.module';

@Module({
  imports: [ProjectsModule, DatabaseModule],
  controllers: [TemplatesController],
  providers: [TemplatesService],
  exports: [TemplatesService],
})
export class TemplatesModule {}
