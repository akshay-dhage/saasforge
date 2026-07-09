import { Injectable, NotFoundException, ConflictException, BadRequestException, ForbiddenException, Logger } from '@nestjs/common';
import * as vm from 'vm';
import { PrismaService } from '../common/prisma.service';
import { ProjectsService } from '../projects/projects.service';

const EXECUTION_TIMEOUT_MS = 3000;
const MAX_LOG_LINES = 50;

export interface FunctionRunResult {
  success: boolean;
  result?: unknown;
  logs: string[];
  error?: string;
  durationMs: number;
}

@Injectable()
export class FunctionsService {
  private readonly logger = new Logger(FunctionsService.name);

  constructor(private prisma: PrismaService, private projectsService: ProjectsService) {}

  // ── Management (dashboard, JWT) ────────────────────────────────────────────

  async create(
    projectId: string,
    userId: string,
    dto: { name: string; entrypoint?: string; runtime?: string; description?: string; code?: string; trigger?: string; tableName?: string },
  ) {
    await this.projectsService.assertOwnerOrAdmin(projectId, userId);

    // Current Prisma schema does not support dashboard fields like description/code/trigger/tableName.
    const exists = await this.prisma.cloudFunction.findUnique({ where: { projectId_name: { projectId, name: dto.name } } });
    if (exists) throw new ConflictException(`A function named "${dto.name}" already exists`);

    return this.prisma.cloudFunction.create({
      data: {
        projectId,
        name: dto.name,
        entrypoint: dto.entrypoint ?? 'handler',
        runtime: dto.runtime ?? 'nodejs',
      },
    });
  }


  async update(
    projectId: string,
    userId: string,
    name: string,
    dto: { entrypoint?: string; runtime?: string },
  ) {
    await this.projectsService.assertOwnerOrAdmin(projectId, userId);
    const fn = await this.getByName(projectId, name);
    return this.prisma.cloudFunction.update({
      where: { id: fn.id },
      data: {
        ...(dto.entrypoint !== undefined && { entrypoint: dto.entrypoint }),
        ...(dto.runtime !== undefined && { runtime: dto.runtime }),
      },
    });
  }


  async list(projectId: string, userId: string) {
    const member = await this.projectsService.isMember(projectId, userId);
    if (!member) throw new ForbiddenException('You are not a member of this project');
    return this.prisma.cloudFunction.findMany({ where: { projectId }, orderBy: { createdAt: 'desc' } });
  }

  async delete(projectId: string, userId: string, name: string) {
    await this.projectsService.assertOwnerOrAdmin(projectId, userId);
    const fn = await this.getByName(projectId, name);
    await this.prisma.cloudFunction.delete({ where: { id: fn.id } });
    return { success: true };
  }

  private async getByName(projectId: string, name: string) {
    const fn = await this.prisma.cloudFunction.findUnique({ where: { projectId_name: { projectId, name } } });
    if (!fn) throw new NotFoundException(`Function "${name}" not found`);
    return fn;
  }

  // Basic static checks — the real safety boundary is the VM sandbox at execution time,
  // not this. This just rejects the most obvious attempts to escape the sandbox.
  private validateCode(code: string) {
    if (code.length > 50_000) throw new BadRequestException('Function code is too long (max 50,000 characters)');
    const banned = ['require(', 'import(', 'process.', '__proto__', 'constructor.constructor'];
    const hit = banned.find((token) => code.includes(token));
    if (hit) throw new BadRequestException(`Function code may not use "${hit}" — sandboxed functions cannot access the host runtime`);
  }

  // ── Execution (called by the auto-API, or internally on table triggers) ───

  async invokeHttp(projectId: string, name: string, input: unknown): Promise<FunctionRunResult> {
    // Current Prisma schema does not store HTTP/trigger configuration nor function source code.
    // Keep the method but fail clearly until schema/code are aligned.
    throw new BadRequestException('Cloud function execution is not supported by current database schema');
  }

  async invokeTrigger(
    projectId: string,
    tableName: string,
    trigger: 'ON_INSERT' | 'ON_UPDATE' | 'ON_DELETE',
    row: unknown,
  ) {
    throw new BadRequestException('Cloud function triggers are not supported by current database schema');
  }


  private async execute(functionId: string, code: string, context: Record<string, unknown>): Promise<FunctionRunResult> {
    const logs: string[] = [];
    const start = Date.now();
    let result: unknown;
    let error: string | undefined;

    const sandboxConsole = {
      log: (...args: unknown[]) => {
        if (logs.length < MAX_LOG_LINES) logs.push(args.map((a) => this.stringify(a)).join(' '));
      },
    };

    const sandbox: Record<string, unknown> = {
      console: sandboxConsole,
      context,
      __result: undefined,
      // Deliberately no `require`, `process`, `fetch`, `setTimeout`, or filesystem access.
      // Functions are pure: input in (`context`), value out (`return` from the wrapper).
    };

    try {
      const vmContext = vm.createContext(sandbox, { codeGeneration: { strings: false, wasm: false } });
      const wrapped = `
        (function() {
          "use strict";
          const handler = (${code});
          __result = handler(context);
        })();
      `;
      vm.runInContext(wrapped, vmContext, { timeout: EXECUTION_TIMEOUT_MS, displayErrors: true });
      result = sandbox.__result;
    } catch (err: any) {
      error = err?.message ?? 'Function execution failed';
    }

    const durationMs = Date.now() - start;

    // Current Prisma schema does not track lastRunAt/lastError.
    await this.prisma.cloudFunction
      .update({
        where: { id: functionId },
        data: {},
      })
      .catch(() => {});


    return { success: !error, result, logs, error, durationMs };
  }

  private stringify(value: unknown): string {
    if (typeof value === 'string') return value;
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
}
