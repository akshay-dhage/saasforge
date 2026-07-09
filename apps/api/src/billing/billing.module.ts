import { Module } from '@nestjs/common';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import { EmailModule } from '../email/email.module';
import { UsageModule } from '../usage/usage.module';
import { PushModule } from '../push/push.module';

@Module({
  imports: [EmailModule, UsageModule, PushModule],
  controllers: [BillingController],
  providers: [BillingService],
  exports: [BillingService],
})
export class BillingModule {}
