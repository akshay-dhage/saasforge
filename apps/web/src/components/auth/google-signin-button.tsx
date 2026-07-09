'use client';

import { GoogleLogin, CredentialResponse } from '@react-oauth/google';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useAuthStore } from '@/lib/auth-store';
import { extractError } from '@/lib/api';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

function isValidGoogleClientId(id: string | undefined) {
  if (!id) return false;
  const v = id.trim();
  if (!v) return false;
  if (v === 'YOUR_GOOGLE_CLIENT_ID') return false;
  if (v.toLowerCase().includes('placeholder')) return false;
  return true;
}

export function GoogleSignInButton() {
  const router = useRouter();
  const { loginWithGoogle } = useAuthStore();


  const handleSuccess = async (credential: CredentialResponse) => {
    if (!credential.credential) {
      toast.error('Google did not return a credential');
      return;
    }
    try {
      await loginWithGoogle(credential.credential);
      toast.success('Welcome!');
      router.push('/dashboard');
    } catch (err) {
      toast.error(extractError(err));
    }
  };

  if (!isValidGoogleClientId(GOOGLE_CLIENT_ID)) {
    return (
      <div className="flex justify-center">
        <div className="text-sm text-muted-foreground">
          Google Sign-In is not configured.
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-center">
      <GoogleLogin
        onSuccess={handleSuccess}
        onError={() => toast.error('Google sign-in failed')}
        width="320"
        theme="outline"
        shape="rectangular"
      />
    </div>
  );
}

