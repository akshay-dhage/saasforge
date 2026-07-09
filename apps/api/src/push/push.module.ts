import { Module } from '@nestjs/common';
import { PushController, ProjectPushController } from './push.controller';
import { PushService } from './push.service';
import { ApiKeysModule } from '../api-keys/api-keys.module';
import { UsageModule } from '../usage/usage.module';

@Module({
  imports: [ApiKeysModule, UsageModule],
  controllers: [PushController, ProjectPushController],
  providers: [PushService],
  exports: [PushService],
})
export class PushModule {}
