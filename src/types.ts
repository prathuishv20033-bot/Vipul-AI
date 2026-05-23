export interface Policy {
  id: string;
  policyNumber: string;
  insurerName: string;
  policyType: string;
  sumInsured: string;
  expiryDate: string;
  premium?: string;
  extraDetails?: string;
}

export interface Message {
  id: string;
  role: "user" | "model";
  content: string;
}

export type AppState = 'login' | 'otp' | 'dashboard' | 'chat';
