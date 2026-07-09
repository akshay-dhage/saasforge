import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class UsageService {
  constructor(private prisma: PrismaService) {}

  async recordRowAdded(projectId: string) {
    // Reuse api_calls counter for now (schema has no row-specific counters)
    await this.recordApiCall(projectId);
  }

  async recordRowDeleted(projectId: string) {
    await this.recordApiCall(projectId);
  }


  async getProjectUsage(projectId: string, userId: string) {
    const member = await this.prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
    });
    if (!member) throw new ForbiddenException('Access denied');

    const [tables, storageStats, recentUsage] = await Promise.all([
      this.prisma.projectTable.count({ where: { projectId } }),
      this.prisma.storageObject.aggregate({
        where: { projectId },
        _sum: { sizeBytes: true },
        _count: true,
      }),
      this.prisma.usageStat.findMany({
        where: { projectId, date: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
        orderBy: { date: 'asc' },
      }),
    ]);

    return {
      tables,
      storageBytes: Number(storageStats._sum.sizeBytes ?? 0),
      storageFiles: storageStats._count,
      recentUsage: recentUsage.map((r: any) => ({ 
        date: r.date.toISOString(),
        apiCalls: r.apiCalls,
        storageMb: r.storageMb,
        dbRows: r.dbRows,
        emailsSent: r.emailsSent,
      })),
    };
  }

  async recordApiCall(projectId: string) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    await this.prisma.usageStat.upsert({
      where: { projectId_date: { projectId, date: today } },
      create: { projectId, date: today, apiCalls: 1 },
      update: { apiCalls: { increment: 1 } },
    });
  }

  async recordEmailSent(projectId: string) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    await this.prisma.usageStat.upsert({
      where: { projectId_date: { projectId, date: today } },
      create: { projectId, date: today, emailsSent: 1 },
      update: { emailsSent: { increment: 1 } },
    });
  }
}
