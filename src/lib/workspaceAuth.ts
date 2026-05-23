import { auth } from './firebase';
import { GoogleAuthProvider, signInWithPopup, User } from 'firebase/auth';

let cachedAccessToken: string | null = localStorage.getItem('vipul_access_token');
let tokenExpiryTime: number | null = localStorage.getItem('vipul_token_expiry') 
  ? parseInt(localStorage.getItem('vipul_token_expiry')!) 
  : null;

const provider = new GoogleAuthProvider();
// Scopes for Gmail have been removed to prevent unverified app errors for normal user accounts.


export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to get access token from Firebase Auth');
    }

    cachedAccessToken = credential.accessToken;
    // Tokens typically expire in 1 hour
    tokenExpiryTime = Date.now() + 3500 * 1000; 
    localStorage.setItem('vipul_access_token', cachedAccessToken);
    localStorage.setItem('vipul_token_expiry', tokenExpiryTime.toString());
    
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Sign in error:', error);
    throw error;
  }
};

export const getAccessToken = (): string | null => {
  if (cachedAccessToken && tokenExpiryTime && Date.now() < tokenExpiryTime) {
    return cachedAccessToken;
  }
  // Token expired or missing
  return null;
};

export const clearToken = () => {
  cachedAccessToken = null;
  tokenExpiryTime = null;
  localStorage.removeItem('vipul_access_token');
  localStorage.removeItem('vipul_token_expiry');
};
