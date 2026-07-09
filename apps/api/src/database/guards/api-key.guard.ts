import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { ApiKeysService } from '../../api-keys/api-keys.service';
import { UsageService } from '../../usage/usage.service';

/**
 * Throws if the API key on the request doesn't carry one of the required scopes.
 * ADMIN scope always passes. Shared by every controller that sits behind ApiKeyGuard
 * (database, SMS, push, NoSQL, functions).
 */
export function assertScope(req: any, ...scopes: string[]) {
  const granted: string[] = req.apiKeyScopes ?? [];
  if (granted.includes('ADMIN')) return;
  if (!scopes.some((s) => granted.includes(s))) {
    throw new ForbiddenException(`API key is missing required scope: ${scopes.join(' or ')}`);
  }
}

/**
 * Guards the auto-generated REST API (`/v1/db/:projectId/:tableName/...`) so that
 * external apps built on top of a project can call it with an API key — the same
 * way they'd call Supabase/Firebase — instead of needing a dashboard user's JWT.
 *
 * Expects header: x-api-key: nxk_xxxxxxxx
 * Also records the call against the project's daily usage stats.
 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private apiKeysService: ApiKeysService, private usageService: UsageService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const rawKey = req.headers['x-api-key'];

    if (!rawKey || typeof rawKey !== 'string') {
      throw new UnauthorizedException('Missing x-api-key header');
    }

    const key = await this.apiKeysService.validateKey(rawKey);
    if (!key) {
      throw new UnauthorizedException('Invalid or revoked API key');
    }

    // Path param :projectId must match the key's own project — keys are project-scoped.
    const projectIdParam = req.params?.projectId;
    if (projectIdParam && projectIdParam !== key.projectId) {
      throw new UnauthorizedException('API key does not belong to this project');
    }

    req.apiKey = key;
    req.apiKeyScopes = key.scopes;

    // Fire-and-forget usage tracking — never block the request on this.
    this.usageService.recordApiCall(key.projectId).catch(() => {});

    return true;
  }
}
