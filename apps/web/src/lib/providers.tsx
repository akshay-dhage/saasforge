'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { useState } from 'react';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

function isValidGoogleClientId(id: string | undefined | null) {
  if (!id) return false;
  const v = id.trim();
  if (!v) return false;
  // Common placeholder values
  if (v === 'YOUR_GOOGLE_CLIENT_ID') return false;
  if (v.toLowerCase().includes('placeholder')) return false;
  return true;
}


export function Providers({ children }: { children: React.ReactNode }) {
  const [qc] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (count, err: any) => {
          if ([401, 403, 404].includes(err?.response?.status)) return false;
          return count < 2;
        },
      },
    },
  }));

  const content = <QueryClientProvider client={qc}>{children}</QueryClientProvider>;

  // Always mount GoogleOAuthProvider so Google OAuth components never render outside it.
  // If NEXT_PUBLIC_GOOGLE_CLIENT_ID is missing/invalid, you may still get a separate
  // client_id-related error (handled by configuration), but the provider tree will be correct.
  const clientId = typeof GOOGLE_CLIENT_ID === 'string' ? GOOGLE_CLIENT_ID : '';

  return <GoogleOAuthProvider clientId={clientId}>{content}</GoogleOAuthProvider>;
}

