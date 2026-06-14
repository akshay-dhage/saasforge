import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { RedisService } from '../common/redis.service';
import { ProjectsService } from '../projects/projects.service';

// ── Column type definitions ─────────────────────────────────────────────────

export type ColumnType =
  | 'text'
  | 'integer'
  | 'float'
  | 'boolean'
  | 'timestamp'
  | 'uuid'
  | 'json'
  | 'bigint';

export interface ColumnDef {
  name: string;
  type: ColumnType;
  required?: boolean;
  unique?: boolean;
  default?: string | number | boolean | null;
}

export interface TableSchema {
  columns: ColumnDef[];
}

// ── Query options ────────────────────────────────────────────────────────────

export interface QueryOptions {
  filter?: string;   // JSON string: { "column": "value" } or { "column": { "$gt": value } }
  sort?: string;     // "column:asc" or "column:desc"
  limit?: number;
  offset?: number;
  select?: string;   // comma-separated columns
}

const TYPE_MAP: Record<ColumnType, string> = {
  text: 'TEXT',
  integer: 'INTEGER',
  float: 'DOUBLE PRECISION',
  boolean: 'BOOLEAN',
  timestamp: 'TIMESTAMPTZ',
  uuid: 'UUID',
  json: 'JSONB',
  bigint: 'BIGINT',
};

@Injectable()
export class DatabaseService {
  private readonly logger = new Logger(DatabaseService.name);

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private projects: ProjectsService,
  ) {}

  // ── Get physical table name ─────────────────────────────────────────────────

  private physicalName(projectId: string, tableName: string): string {
    // Namespace tables per project to avoid collisions
    const safeProject = projectId.replace(/-/g, '_');
    return `p_${safeProject}_${tableName}`;
  }

  // ── Validate identifier (prevent SQL injection in table/column names) ────────

  private validateIdentifier(name: string): void {
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,62}$/.test(name)) {
      throw new BadRequestException(
        `Invalid identifier "${name}". Must start with a letter, contain only letters, numbers, underscores, and be max 63 chars.`,
      );
    }
    // Block reserved words
    const reserved = ['id', 'created_at', 'updated_at', 'deleted_at'];
    if (reserved.includes(name.toLowerCase())) {
      throw new BadRequestException(
        `"${name}" is a reserved column name. These are added automatically: ${reserved.join(', ')}`,
      );
    }
  }

  // ── Create table ────────────────────────────────────────────────────────────

  async createTable(projectId: string, userId: string, tableName: string, schema: any) {
    const safeName = `proj_${projectId.replace(/-/g, '_')}_${tableName}`;
    const columnsSql = schema.columns.map((col: any) => {
      const typeMap: any = {
        text: 'TEXT',
        integer: 'INTEGER',
        boolean: 'BOOLEAN',
        timestamp: 'TIMESTAMPTZ',
        uuid: 'UUID',
        float: 'FLOAT',
        json: 'JSONB',
      };
      const type = typeMap[col.type] || 'TEXT';
      const notNull = col.required ? 'NOT NULL' : '';
      const unique = col.unique ? 'UNIQUE' : '';
      return `"${col.name}" ${type} ${notNull} ${unique}`.trim();
    }).join(', ');

    await this.prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "${safeName}" (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        ${columnsSql},
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    await this.prisma.projectTable.create({
      data: { projectId, name: tableName, displayName: tableName, schemaJson: schema },
    });

    return { table: tableName, columns: schema.columns };
  }

  // ── List tables ─────────────────────────────────────────────────────────────

  async listTables(projectId: string, userId: string) {
    const isMember = await this.projects.isMember(projectId, userId);
    if (!isMember) throw new ForbiddenException('Not a project member');

    return this.prisma.projectTable.findMany({
      where: { projectId },
      orderBy: { createdAt: 'asc' },
    });
  }

  // ── Get table schema ────────────────────────────────────────────────────────

  async getTableSchema(projectId: string, tableName: string, userId: string) {
    const isMember = await this.projects.isMember(projectId, userId);
    if (!isMember) throw new ForbiddenException('Not a project member');

    const table = await this.prisma.projectTable.findUnique({
      where: { projectId_name: { projectId, name: tableName } },
    });
    if (!table) throw new NotFoundException(`Table "${tableName}" not found`);

    return table;
  }

  // ── Delete table ────────────────────────────────────────────────────────────

  async deleteTable(projectId: string, tableName: string, userId: string) {
    await this.projects.assertOwnerOrAdmin(projectId, userId);

    const table = await this.prisma.projectTable.findUnique({
      where: { projectId_name: { projectId, name: tableName } },
    });
    if (!table) throw new NotFoundException(`Table "${tableName}" not found`);

    const physical = this.physicalName(projectId, tableName);
    await this.prisma.$executeRawUnsafe(`DROP TABLE IF EXISTS "${physical}"`);
    await this.prisma.projectTable.delete({ where: { id: table.id } });
    await this.redis.invalidateSchema(projectId, tableName);

    return { message: `Table "${tableName}" deleted` };
  }

  // ── SELECT rows ─────────────────────────────────────────────────────────────

  async selectRows(projectId: string, tableName: string, opts: QueryOptions) {
    const safeName = `proj_${projectId.replace(/-/g, '_')}_${tableName}`;
    const limit = Math.min(opts.limit || 50, 1000);
    const offset = opts.offset || 0;
    let query = `SELECT * FROM "${safeName}"`;
    if (opts.filter) {
      const filter = JSON.parse(opts.filter as any);
      const conditions = Object.entries(filter).map(([k, v]) => `"${k}" = '${v}'`).join(' AND ');
      query += ` WHERE ${conditions}`;
    }
    if (opts.sort) {
      const [col, dir] = opts.sort.split(':');
      query += ` ORDER BY "${col}" ${dir?.toUpperCase() === 'DESC' ? 'DESC' : 'ASC'}`;
    }
    query += ` LIMIT ${limit} OFFSET ${offset}`;

    return this.prisma.$queryRawUnsafe(query);
  }

  // ── INSERT row ──────────────────────────────────────────────────────────────

  async insertRow(projectId: string, tableName: string, data: Record<string, any>) {
    const safeName = `proj_${projectId.replace(/-/g, '_')}_${tableName}`;
    const keys = Object.keys(data);
    const values = Object.values(data);
    const cols = keys.map((k) => `"${k}"`).join(', ');
    const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');
    const result: any[] = await this.prisma.$queryRawUnsafe(
      `INSERT INTO "${safeName}" (${cols}) VALUES (${placeholders}) RETURNING *`,
      ...values,
    );
    return result[0];
  }

  // ── UPDATE row ──────────────────────────────────────────────────────────────

  async updateRow(
    projectId: string,
    tableName: string,
    rowId: string,
    data: Record<string, any>,
  ) {
    const safeName = `proj_${projectId.replace(/-/g, '_')}_${tableName}`;
    const keys = Object.keys(data);
    const values = Object.values(data);
    const setClauses = keys.map((k, i) => `"${k}" = $${i + 1}`).join(', ');
    const result: any[] = await this.prisma.$queryRawUnsafe(
      `UPDATE "${safeName}" SET ${setClauses}, updated_at = NOW() WHERE id = $${keys.length + 1} RETURNING *`,
      ...values,
      rowId,
    );
    return result[0];
  }

  // ── DELETE row ──────────────────────────────────────────────────────────────

  async deleteRow(projectId: string, tableName: string, rowId: string) {
    const safeName = `proj_${projectId.replace(/-/g, '_')}_${tableName}`;
    await this.prisma.$executeRawUnsafe(`DELETE FROM "${safeName}" WHERE id = $1`, rowId);
    return { deleted: true, id: rowId };
  }

  // ── Private helpers ─────────────────────────────────────────────────────────

  private async assertTableExists(projectId: string, tableName: string) {
    const cached = await this.redis.getCachedSchema(projectId, tableName);
    if (cached) return;

    const table = await this.prisma.projectTable.findUnique({
      where: { projectId_name: { projectId, name: tableName } },
    });
    if (!table) throw new NotFoundException(`Table "${tableName}" not found`);
  }

  private async getSchema(projectId: string, tableName: string): Promise<TableSchema> {
    const cached = await this.redis.getCachedSchema(projectId, tableName);
    if (cached) return cached as TableSchema;

    const table = await this.prisma.projectTable.findUnique({
      where: { projectId_name: { projectId, name: tableName } },
    });
    if (!table) throw new NotFoundException(`Table "${tableName}" not found`);

    const schema = table.schemaJson as unknown as TableSchema;
    await this.redis.cacheTableSchema(projectId, tableName, schema);
    return schema;
  }

  private validateRowData(data: Record<string, any>, schema: TableSchema) {
    const validCols = new Set(schema.columns.map((c) => c.name));
    for (const key of Object.keys(data)) {
      if (!validCols.has(key)) {
        throw new BadRequestException(
          `Column "${key}" does not exist. Valid columns: ${[...validCols].join(', ')}`,
        );
      }
    }
    // Check required columns
    for (const col of schema.columns) {
      if (col.required && col.default === undefined && !(col.name in data)) {
        throw new BadRequestException(`Column "${col.name}" is required`);
      }
    }
  }

  private buildWhere(filter?: string): { where: string; params: any[] } {
    if (!filter) return { where: '', params: [] };

    try {
      const parsed = JSON.parse(filter);
      const conditions: string[] = [];
      const params: any[] = [];

      for (const [col, value] of Object.entries(parsed)) {
        if (typeof value === 'object' && value !== null) {
          // Operators: $gt, $gte, $lt, $lte, $like, $in
          for (const [op, val] of Object.entries(value as Record<string, any>)) {
            params.push(val);
            const idx = params.length;
            switch (op) {
              case '$gt': conditions.push(`"${col}" > $${idx}`); break;
              case '$gte': conditions.push(`"${col}" >= $${idx}`); break;
              case '$lt': conditions.push(`"${col}" < $${idx}`); break;
              case '$lte': conditions.push(`"${col}" <= $${idx}`); break;
              case '$like': conditions.push(`"${col}" ILIKE $${idx}`); break;
              case '$in':
                params.pop();
                conditions.push(`"${col}" = ANY($${params.length + 1}::text[])`);
                params.push(val);
                break;
              default: params.pop();
            }
          }
        } else {
          params.push(value);
          conditions.push(`"${col}" = $${params.length}`);
        }
      }

      return { where: conditions.join(' AND '), params };
    } catch {
      return { where: '', params: [] };
    }
  }

  private buildOrderBy(sort?: string): string {
    if (!sort) return 'ORDER BY "created_at" DESC';

    const [col, dir] = sort.split(':');
    const direction = dir?.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    return `ORDER BY "${col}" ${direction}`;
  }

  private escapeDefault(value: any, type: ColumnType): string {
    if (type === 'text') return `'${String(value).replace(/'/g, "''")}'`;
    if (type === 'boolean') return value ? 'TRUE' : 'FALSE';
    if (type === 'uuid') return `'${value}'::uuid`;
    return String(value);
  }
}

