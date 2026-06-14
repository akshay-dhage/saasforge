import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class UsageService {
  constructor(private prisma: PrismaService) {}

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
}
