import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { CommonModule } from './common/common.module';
import { AuthModule } from './auth/auth.module';
import { ProjectsModule } from './projects/projects.module';
import { DatabaseModule } from './database/database.module';
import { StorageModule } from './storage/storage.module';
import { EmailModule } from './email/email.module';
import { BillingModule } from './billing/billing.module';
import { UsageModule } from './usage/usage.module';
import { ApiKeysModule } from './api-keys/api-keys.module';
import { TeamModule } from './team/team.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    CommonModule,
    AuthModule,
    ProjectsModule,
    DatabaseModule,
    StorageModule,
    EmailModule,
    BillingModule,
    UsageModule,
    ApiKeysModule,
    TeamModule,
  ],
})
export class AppModule {}
