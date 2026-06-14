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
  useQuery({ queryKey: ['projects', projectId, 'tables'], queryFn: async () => (await api.get(`/database/${projectId}/tables`)).data as DbTable[], enabled: !!projectId });

// ─── Storage ──────────────────────────────────────────────────────────────────
export const useStorageBuckets = (projectId: string) =>
  useQuery({ queryKey: ['projects', projectId, 'storage'], queryFn: async () => (await api.get(`/storage/${projectId}/buckets`)).data as StorageBucket[], enabled: !!projectId });
