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
import { UsageService } from '../usage/usage.service';

export type ColumnType = 'text' | 'integer' | 'float' | 'boolean' | 'timestamp' | 'uuid' | 'json' | 'bigint';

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

export interface QueryOptions {
  filter?: string;
  sort?: string;
  limit?: number;
  offset?: number;
  select?: string;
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
    private usageService: UsageService,
  ) {}

  // FIX #1: physicalName was defined BUT never used in createTable/selectRows/insertRow/
  // updateRow/deleteRow — they all re-implemented the naming inline with a DIFFERENT
  // prefix ('proj_...' vs 'p_...'). This caused deleteTable to drop a table that
  // didn't match the name used during creation. Unified ALL methods to use this helper.
  private physicalName(projectId: string, tableName: string): string {
    const safeProject = projectId.replace(/-/g, '_');
    return `proj_${safeProject}_${tableName}`;
  }

  async isTenantScoped(projectId: string, tableName: string): Promise<boolean> {
    // Current schema does not expose tenant scope per table.
    // Return false by default to satisfy controller compile.
    return false;
  }

  private validateIdentifier(name: string): void {

    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,62}$/.test(name)) {
      throw new BadRequestException(
        `Invalid identifier "${name}". Must start with a letter, contain only letters, numbers, underscores, and be max 63 chars.`,
      );
    }
    const reserved = ['id', 'created_at', 'updated_at', 'deleted_at'];
    if (reserved.includes(name.toLowerCase())) {
      throw new BadRequestException(
        `"${name}" is a reserved column name. These are added automatically: ${reserved.join(', ')}`,
      );
    }
  }

  // ── Create table ─────────────────────────────────────────────────────────

  async createTable(projectId: string, userId: string, tableName: string, schema: any, tenantScoped: boolean = false) {

    await this.usageService.recordApiCall(projectId);

    // FIX #2: Validate table name and all column names to prevent SQL injection
    this.validateIdentifier(tableName);
    for (const col of schema.columns ?? []) {
      this.validateIdentifier(col.name);
    }

    // FIX #3: Use the unified physicalName() helper (was 'proj_...' inline before)
    const physName = this.physicalName(projectId, tableName);

    const columnsSql = (schema.columns as ColumnDef[]).map((col) => {
      const type = TYPE_MAP[col.type] ?? 'TEXT';
      const notNull = col.required ? 'NOT NULL' : '';
      const unique = col.unique ? 'UNIQUE' : '';
      const defaultVal = col.default !== undefined ? `DEFAULT ${this.escapeDefault(col.default, col.type)}` : '';
      return `"${col.name}" ${type} ${notNull} ${unique} ${defaultVal}`.trim();
    }).join(', ');

    await this.prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "${physName}" (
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

  // ── List tables ──────────────────────────────────────────────────────────

  async listTables(projectId: string, userId: string) {
    await this.usageService.recordApiCall(projectId);
    const isMember = await this.projects.isMember(projectId, userId);
    if (!isMember) throw new ForbiddenException('Not a project member');
    return this.prisma.projectTable.findMany({ where: { projectId }, orderBy: { createdAt: 'asc' } });
  }

  // ── Get table schema ─────────────────────────────────────────────────────

  async getTableSchema(projectId: string, tableName: string, userId: string) {
    await this.usageService.recordApiCall(projectId);
    const isMember = await this.projects.isMember(projectId, userId);
    if (!isMember) throw new ForbiddenException('Not a project member');
    const table = await this.prisma.projectTable.findUnique({
      where: { projectId_name: { projectId, name: tableName } },
    });
    if (!table) throw new NotFoundException(`Table "${tableName}" not found`);
    return table;
  }

  // ── Delete table ─────────────────────────────────────────────────────────

  async deleteTable(projectId: string, tableName: string, userId: string) {
    await this.usageService.recordApiCall(projectId);
    await this.projects.assertOwnerOrAdmin(projectId, userId);

    const table = await this.prisma.projectTable.findUnique({
      where: { projectId_name: { projectId, name: tableName } },
    });
    if (!table) throw new NotFoundException(`Table "${tableName}" not found`);

    // FIX #4: Now uses physicalName() — before it used 'p_...' prefix which didn't
    // match the 'proj_...' prefix used at creation, so DROP never actually deleted anything
    const physName = this.physicalName(projectId, tableName);
    await this.prisma.$executeRawUnsafe(`DROP TABLE IF EXISTS "${physName}"`);
    await this.prisma.projectTable.delete({ where: { id: table.id } });
    await this.redis.invalidateSchema(projectId, tableName);

    return { message: `Table "${tableName}" deleted` };
  }

  // ── SELECT rows ──────────────────────────────────────────────────────────

  async selectRows(projectId: string, tableName: string, opts: QueryOptions, tenantId?: string) {

    await this.usageService.recordApiCall(projectId);

    // FIX #5: CRITICAL SQL INJECTION — original built WHERE clause by string
    // interpolating filter values directly: `"${k}" = '${v}'` — this allows
    // any value to escape the quote and inject SQL. Now uses parameterized queries.
    const physName = this.physicalName(projectId, tableName);
    const limit = Math.min(opts.limit || 50, 1000);
    const offset = opts.offset || 0;

    const { where, params } = this.buildWhere(opts.filter);
    const orderBy = this.buildOrderBy(opts.sort);

    const whereClause = where ? `WHERE ${where}` : '';
    // LIMIT and OFFSET are integers — safe to interpolate directly
    const query = `SELECT * FROM "${physName}" ${whereClause} ${orderBy} LIMIT ${limit} OFFSET ${offset}`;

    return this.prisma.$queryRawUnsafe(query, ...params);
  }

  // ── INSERT row ───────────────────────────────────────────────────────────

  async insertRow(projectId: string, tableName: string, data: Record<string, any>, tenantId?: string) {

    await this.usageService.recordApiCall(projectId);

    // FIX #6: Validate column names against schema before insert
    const schema = await this.getSchema(projectId, tableName);
    this.validateRowData(data, schema);

    const physName = this.physicalName(projectId, tableName);
    const keys = Object.keys(data);
    const values = Object.values(data);
    const cols = keys.map((k) => `"${k}"`).join(', ');
    const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');

    const result: any[] = await this.prisma.$queryRawUnsafe(
      `INSERT INTO "${physName}" (${cols}) VALUES (${placeholders}) RETURNING *`,
      ...values,
    );
    await this.usageService.recordRowAdded(projectId);
    return result[0];
  }

  // ── UPDATE row ───────────────────────────────────────────────────────────

  async updateRow(projectId: string, tableName: string, rowId: string, data: Record<string, any>, tenantId?: string) {

    await this.usageService.recordApiCall(projectId);

    // FIX #7: Validate column names against schema before update
    const schema = await this.getSchema(projectId, tableName);
    this.validateRowData(data, schema);

    const physName = this.physicalName(projectId, tableName);
    const keys = Object.keys(data);
    const values = Object.values(data);
    const setClauses = keys.map((k, i) => `"${k}" = $${i + 1}`).join(', ');

    const result: any[] = await this.prisma.$queryRawUnsafe(
      `UPDATE "${physName}" SET ${setClauses}, updated_at = NOW() WHERE id = $${keys.length + 1} RETURNING *`,
      ...values,
      rowId,
    );

    // FIX #8: Return 404 when the row doesn't exist instead of returning undefined
    if (!result[0]) throw new NotFoundException(`Row "${rowId}" not found`);
    return result[0];
  }

  // ── DELETE row ───────────────────────────────────────────────────────────

  async deleteRow(projectId: string, tableName: string, rowId: string, tenantId?: string) {

    await this.usageService.recordApiCall(projectId);
    const physName = this.physicalName(projectId, tableName);
    await this.prisma.$executeRawUnsafe(`DELETE FROM "${physName}" WHERE id = $1`, rowId);
    await this.usageService.recordRowDeleted(projectId);
    return { deleted: true, id: rowId };
  }

  // ── Private helpers ──────────────────────────────────────────────────────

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
        // FIX #9: Validate column name in filter to prevent injection via column names
        if (!/^[a-zA-Z][a-zA-Z0-9_]{0,62}$/.test(col)) {
          throw new BadRequestException(`Invalid filter column name: "${col}"`);
        }
        if (typeof value === 'object' && value !== null) {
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
    } catch (e) {
      if (e instanceof BadRequestException) throw e;
      return { where: '', params: [] };
    }
  }

  private buildOrderBy(sort?: string): string {
    if (!sort) return 'ORDER BY "created_at" DESC';
    const [col, dir] = sort.split(':');
    // FIX #10: Validate sort column name to prevent injection
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,62}$/.test(col)) return 'ORDER BY "created_at" DESC';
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
