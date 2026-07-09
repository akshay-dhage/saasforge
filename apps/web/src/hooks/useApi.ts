import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

// ─── Types ────────────────────────────────────────────────────────────────────
export interface Project {
  id: string; name: string; slug: string; description?: string;
  plan: string; region: string; createdAt: string;
  owner: { id: string; name: string; email: string };
  _count: { members: number; tables: number; storageObjects: number; apiKeys: number };
}
export interface ApiKey {
  id: string; name: string; prefix: string; scopes: string[];
  lastUsedAt?: string; expiresAt?: string; revokedAt?: string; createdAt: string;
}
export interface TeamMember {
  id: string; role: string; joinedAt?: string;
  user: { id: string; name: string; email: string; avatarUrl?: string };
}
export interface DbTable {
  id: string; name: string; displayName: string; rowCount: number;
  rlsEnabled: boolean; createdAt: string;
}
export interface StorageBucket {
  id: string; name: string; isPublic: boolean; createdAt: string;
  _count?: { objects: number };
}
export interface ProjectUsage {
  tables: number; storageBytes: number; storageFiles: number;
  recentUsage: { date: string; apiCalls: number; storageMb: number; dbRows: number; emailsSent: number }[];
}

// ─── Projects ─────────────────────────────────────────────────────────────────
export const useProjects = () =>
  useQuery({ queryKey: ['projects'], queryFn: async () => (await api.get('/projects')).data as Project[] });

export const useProject = (id: string) =>
  useQuery({ queryKey: ['projects', id], queryFn: async () => (await api.get(`/projects/${id}`)).data, enabled: !!id });

export const useProjectUsage = (id: string) =>
  useQuery({ queryKey: ['projects', id, 'usage'], queryFn: async () => (await api.get(`/projects/${id}/usage`)).data as ProjectUsage, enabled: !!id });

export const useCreateProject = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { name: string; description?: string; region?: string }) => (await api.post('/projects', p)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects'] }),
  });
};

export const useDeleteProject = (id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => (await api.delete(`/projects/${id}`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects'] }),
  });
};

// ─── API Keys ─────────────────────────────────────────────────────────────────
export const useApiKeys = (projectId: string) =>
  useQuery({ queryKey: ['projects', projectId, 'api-keys'], queryFn: async () => (await api.get(`/projects/${projectId}/api-keys`)).data as ApiKey[], enabled: !!projectId });

export const useCreateApiKey = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { name: string; scopes: string[]; expiresAt?: string }) =>
      (await api.post(`/projects/${projectId}/api-keys`, p)).data as { key: string; apiKey: ApiKey },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', projectId, 'api-keys'] }),
  });
};

export const useRevokeApiKey = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (keyId: string) => api.delete(`/projects/${projectId}/api-keys/${keyId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', projectId, 'api-keys'] }),
  });
};

// ─── Team ─────────────────────────────────────────────────────────────────────
export const useTeam = (projectId: string) =>
  useQuery({ queryKey: ['projects', projectId, 'team'], queryFn: async () => (await api.get(`/projects/${projectId}/team`)).data as TeamMember[], enabled: !!projectId });

export const useInviteTeamMember = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { email: string; role: string }) => (await api.post(`/projects/${projectId}/team/invite`, p)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', projectId, 'team'] }),
  });
};

export const useRemoveTeamMember = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (memberId: string) => api.delete(`/projects/${projectId}/team/${memberId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', projectId, 'team'] }),
  });
};

// ─── Database ─────────────────────────────────────────────────────────────────
export const useTables = (projectId: string) =>
  useQuery({ queryKey: ['projects', projectId, 'tables'], queryFn: async () => (await api.get(`/projects/${projectId}/tables`)).data as DbTable[], enabled: !!projectId });

export interface ColumnDef {
  name: string;
  type: 'text' | 'integer' | 'float' | 'boolean' | 'timestamp' | 'uuid' | 'json' | 'bigint';
  required?: boolean;
  unique?: boolean;
}

export const useCreateTable = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { name: string; columns: ColumnDef[]; tenantScoped?: boolean }) =>
      (await api.post(`/projects/${projectId}/tables`, p)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', projectId, 'tables'] }),
  });
};

export const useDeleteTable = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (tableName: string) => api.delete(`/projects/${projectId}/tables/${tableName}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', projectId, 'tables'] }),
  });
};

// ─── NoSQL ────────────────────────────────────────────────────────────────────
export interface NosqlCollection {
  id: string; name: string; createdAt: string; _count?: { documents: number };
}

export const useNosqlCollections = (projectId: string) =>
  useQuery({ queryKey: ['projects', projectId, 'nosql'], queryFn: async () => (await api.get(`/projects/${projectId}/nosql/collections`)).data as NosqlCollection[], enabled: !!projectId });

export const useCreateNosqlCollection = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => (await api.post(`/projects/${projectId}/nosql/collections`, { name })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', projectId, 'nosql'] }),
  });
};

export const useDeleteNosqlCollection = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => api.delete(`/projects/${projectId}/nosql/collections/${name}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', projectId, 'nosql'] }),
  });
};

// ─── Cloud Functions ──────────────────────────────────────────────────────────
export interface CloudFunction {
  id: string; name: string; description?: string; code: string;
  trigger: 'HTTP' | 'ON_INSERT' | 'ON_UPDATE' | 'ON_DELETE'; tableName?: string;
  enabled: boolean; lastRunAt?: string; lastError?: string; createdAt: string;
}

export const useFunctions = (projectId: string) =>
  useQuery({ queryKey: ['projects', projectId, 'functions'], queryFn: async () => (await api.get(`/projects/${projectId}/functions`)).data as CloudFunction[], enabled: !!projectId });

export const useCreateFunction = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { name: string; description?: string; code: string; trigger?: string; tableName?: string }) =>
      (await api.post(`/projects/${projectId}/functions`, p)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', projectId, 'functions'] }),
  });
};

export const useUpdateFunction = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, ...p }: { name: string; code?: string; description?: string; enabled?: boolean }) =>
      (await api.patch(`/projects/${projectId}/functions/${name}`, p)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', projectId, 'functions'] }),
  });
};

export const useDeleteFunction = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => api.delete(`/projects/${projectId}/functions/${name}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', projectId, 'functions'] }),
  });
};

export const useTestFunction = (projectId: string) =>
  useMutation({
    mutationFn: async ({ name, input }: { name: string; input: unknown }) =>
      (await api.post(`/projects/${projectId}/functions/${name}/test`, input)).data,
  });

// ─── SMS ──────────────────────────────────────────────────────────────────────
export interface SmsLogEntry {
  id: string; to: string; body: string; purpose: string; status: string; sentAt: string;
}

// SMS send/logs go through the API-key auto-API (not the dashboard JWT), so they're
// called directly with the project's API key rather than through the `api` client here.

// ─── Custom Domains ───────────────────────────────────────────────────────────
export interface CustomDomain {
  id: string; domain: string; status: 'PENDING' | 'VERIFIED' | 'FAILED'; verifyToken: string; verifiedAt?: string; createdAt: string;
}

export const useDomains = (projectId: string) =>
  useQuery({ queryKey: ['projects', projectId, 'domains'], queryFn: async () => (await api.get(`/projects/${projectId}/domains`)).data as CustomDomain[], enabled: !!projectId });

export const useAddDomain = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (domain: string) => (await api.post(`/projects/${projectId}/domains`, { domain })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', projectId, 'domains'] }),
  });
};

export const useVerifyDomain = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (domainId: string) => (await api.post(`/projects/${projectId}/domains/${domainId}/verify`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', projectId, 'domains'] }),
  });
};

export const useRemoveDomain = (projectId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (domainId: string) => api.delete(`/projects/${projectId}/domains/${domainId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', projectId, 'domains'] }),
  });
};

// ─── Templates ────────────────────────────────────────────────────────────────
export interface Template {
  id: string; slug: string; name: string; description: string; category: string; iconName: string;
}

export const useTemplates = () =>
  useQuery({ queryKey: ['templates'], queryFn: async () => (await api.get('/templates')).data as Template[] });

export const useCreateProjectFromTemplate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ slug, projectName }: { slug: string; projectName: string }) =>
      (await api.post(`/templates/${slug}/create-project`, { projectName })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects'] }),
  });
};

// ─── Push Notifications ───────────────────────────────────────────────────────
export interface AppNotification {
  id: string; type: string; title: string; message: string; readAt?: string; createdAt: string;
}

export const useNotifications = (projectId?: string, unreadOnly = false) =>
  useQuery({
    queryKey: ['notifications', projectId ?? 'all', unreadOnly],
    queryFn: async () => (await api.get('/push/notifications', { params: { projectId, unread: unreadOnly ? 'true' : undefined } })).data as AppNotification[],
  });

export const useMarkNotificationRead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => api.post(`/push/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
};

export const useMarkAllNotificationsRead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (projectId?: string) => api.post('/push/notifications/read-all', null, { params: { projectId } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
};

// ─── Storage ──────────────────────────────────────────────────────────────────
export const useStorageBuckets = (projectId: string) =>
  useQuery({ queryKey: ['projects', projectId, 'storage'], queryFn: async () => (await api.get(`/storage/${projectId}/buckets`)).data as StorageBucket[], enabled: !!projectId });
