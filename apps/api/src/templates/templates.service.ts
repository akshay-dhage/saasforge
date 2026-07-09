import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { ProjectsService } from '../projects/projects.service';
import { DatabaseService } from '../database/database.service';

interface TemplateTableSpec {
  name: string;
  displayName: string;
  columns: Array<{ name: string; type: string; required?: boolean; unique?: boolean }>;
  seedRows?: Array<Record<string, unknown>>;
}

@Injectable()
export class TemplatesService {
  constructor(
    private prisma: PrismaService,
    private projectsService: ProjectsService,
    private databaseService: DatabaseService,
  ) {}

  async list() {
    return this.prisma.template.findMany({ orderBy: { name: 'asc' } });
  }

  async getBySlug(slug: string) {
    // Current Prisma schema defines Template uniqueness using a compound key (projectId_key).
    // We don't have projectId here, so fall back to scanning by `key`.
    const template = await this.prisma.template.findFirst({ where: { key: slug } });
    if (!template) throw new NotFoundException(`Template "${slug}" not found`);
    return template;
  }


  // Creates a new project, then provisions every table the template defines, seeding
  // any starter rows. This is the "one click" part of "ready-to-use business templates" —
  // someone gets a working schema with sample data instead of an empty project.
  async createProjectFromTemplate(userId: string, templateSlug: string, projectName: string) {
    const template = await this.getBySlug(templateSlug);

    // Current Prisma schema stores template definition in `body` (string).
    // Best-effort: if it looks like JSON, parse into TemplateTableSpec[]; otherwise treat as empty.
    let tables: TemplateTableSpec[] = [];
    try {
      const parsed = JSON.parse(template.body);
      if (Array.isArray(parsed)) tables = parsed as TemplateTableSpec[];
    } catch {
      tables = [];
    }


    const project = await this.projectsService.create(userId, { name: projectName });
    await this.prisma.project.update({ where: { id: project.id }, data: { templateId: template.id } });

    for (const table of tables) {
      await this.databaseService.createTable(project.id, userId, table.name, { columns: table.columns });
      if (table.seedRows?.length) {
        for (const row of table.seedRows) {
          await this.databaseService.insertRow(project.id, table.name, row);
        }
      }
    }

    return { ...project, templateId: template.id };
  }
}
