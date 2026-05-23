import React, { useState, useEffect } from 'react';
import { Phone, ShieldCheck, ArrowRight, Loader2, User, ArrowLeft, MessageCircle } from 'lucide-react';
import { VipulLogo } from './VipulLogo';

import { auth } from '../lib/firebase';
import { googleSignIn } from '../lib/workspaceAuth';

interface LoginViewProps {
  onLogin: (isGuest: boolean) => void;
}

export function LoginView({ onLogin }: LoginViewProps) {
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);

  const handleGoogleLogin = async () => {
    try {
      await googleSignIn();
      onLogin(false);
    } catch (error: any) {
      console.error('OAuth error:', error);
      if (error?.code === 'auth/popup-closed-by-user') {
        alert('Sign in was canceled. If the popup closed automatically, your browser may be blocking cross-origin popups in this preview frame. Please try opening the app in a new tab (using the button in the top right).');
      } else {
        alert('Failed to initiate Google login. ' + (error?.message || ''));
      }
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phone.length < 10) return;
    setLoading(true);
    
    try {
      const res = await fetch("/api/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone })
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        alert(data.error + (data.details ? `\n\n${data.details}` : ''));
      } else {
        setStep('otp');
      }
    } catch (err: any) {
      alert("Failed to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length < 4) return;
    setLoading(true);
    
    try {
      const res = await fetch("/api/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, otp })
      });
      
      const data = await res.json();
      
      if (res.ok && data.success) {
        onLogin(false);
      } else {
        alert(data.error || 'Invalid OTP. Please check the code sent to your phone and try again.');
        setOtp('');
      }
    } catch (err: any) {
      alert("Failed to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto flex flex-col items-center justify-center w-full bg-mesh p-0 sm:p-4 font-sans selection:bg-[#0a1275]/10 relative z-0">
      {/* Decorative background shapes that float */}
      <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-[#0a1275]/10 rounded-full blur-[80px] -z-10 animate-pulse"></div>
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-[#e30713]/10 rounded-full blur-[100px] -z-10 animate-pulse" style={{ animationDelay: '2s' }}></div>

      <div className="w-full sm:max-w-md sm:glass-panel bg-white/40 backdrop-blur-md sm:bg-white/70 sm:rounded-3xl p-6 sm:p-8 relative z-10 flex flex-col justify-center min-h-full sm:min-h-0 border-0 sm:border border-white/40 shadow-none sm:shadow-[0_8px_32px_rgba(0,0,0,0.04)]">
        <div className="flex justify-center mb-8 px-2 sm:px-0">
          <VipulLogo className="w-full max-w-[280px] sm:max-w-[360px] h-auto drop-shadow-sm hover:scale-105 transition-transform" />
        </div>

        
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Customer Portal</h1>
          <p className="text-sm text-slate-500 mt-2">Sign in to manage policies and get personalized recommendations, or ask general questions as a guest.</p>
        </div>

        {step === 'phone' ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Phone Number</label>
              <div className="relative flex items-center">
                <div className="absolute left-3 text-slate-400">
                  <Phone className="w-5 h-5" />
                </div>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="Enter mobile number"
                  className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#0a1275]/20 focus:border-[#0a1275]/40 outline-none transition-all text-slate-900"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading || phone.length < 10}
              className="w-full py-3 px-4 bg-gradient-to-br from-[#0a1275] to-[#1e2a9b] hover:from-[#0a1275] hover:to-[#0a1275] text-white rounded-xl font-semibold shadow-md shadow-blue-900/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:active:scale-100"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Send OTP'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
            <div className="relative mt-6 mb-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-slate-500">Or continue with</span>
              </div>
            </div>
            
            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full mb-6 py-3 px-4 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl font-semibold shadow-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Google
            </button>
            
            <div className="pt-6 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onLogin(true)}
                className="w-full py-3 px-4 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl font-semibold shadow-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2"
              >
                <User className="w-4 h-4 text-slate-400" />
                Continue as Guest
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="flex items-center mb-1">
              <button
                type="button"
                onClick={() => { setStep('phone'); setOtp(''); }}
                className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Enter OTP</label>
              <div className="relative flex items-center">
                <div className="absolute left-3 text-slate-400">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <input
                  type="text"
                  required
                  value={otp}
                  onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="4-digit code"
                  className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#0a1275]/20 focus:border-[#0a1275]/40 outline-none transition-all text-slate-900 tracking-widest font-mono text-lg"
                />
              </div>
              <p className="text-xs text-slate-500 mt-2 text-center">We sent a code to {phone}</p>
            </div>
            <button
              type="submit"
              disabled={loading || otp.length < 4}
              className="w-full py-3 px-4 bg-gradient-to-br from-[#0a1275] to-[#1e2a9b] hover:from-[#0a1275] hover:to-[#0a1275] text-white rounded-xl font-semibold shadow-md shadow-blue-900/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:active:scale-100"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Verify & Login'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
