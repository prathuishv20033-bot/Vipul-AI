import { auth } from './firebase';
import { GoogleAuthProvider, signInWithPopup, User } from 'firebase/auth';

let cachedAccessToken: string | null = null;

const provider = new GoogleAuthProvider();
// Scopes for Gmail have been removed because requiring them blocks arbitrary Google accounts
// from logging in (unless the GCP project undergoes a Verification Process).


export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to get access token from Firebase Auth');
    }

    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Sign in error:', error);
    throw error;
  }
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const clearToken = () => {
  cachedAccessToken = null;
};
