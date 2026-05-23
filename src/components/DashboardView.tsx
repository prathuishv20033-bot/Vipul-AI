import React, { useRef, useState } from 'react';
import { ArrowLeft, Plus, FileText, UploadCloud, MessageSquare, Briefcase, Calendar, Shield, Loader2, LogOut, ArrowRight, X, User, Camera, Mail, BellRing, AlertCircle, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Policy } from '../types';
import { auth } from '../lib/firebase';
import { VipulLogo } from './VipulLogo';
import { googleSignIn, getAccessToken } from '../lib/workspaceAuth';

const checkExpiry = (dateString: string) => {
  if (!dateString || dateString.toLowerCase() === 'n/a' || String(dateString).trim() === '') return { expired: false, expiringSoon: false, daysLeft: 0 };
  let date = new Date(dateString);
  if (isNaN(date.getTime())) {
    const parts = dateString.split(/[-/]/);
    if (parts.length === 3) {
      // Assuming DD/MM/YYYY
      date = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
    }
  }
  if (isNaN(date.getTime())) return { expired: false, expiringSoon: false, daysLeft: 0 };
  
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);

  const diffTime = date.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  return {
    expired: diffDays < 0,
    expiringSoon: diffDays >= 0 && diffDays <= 30,
    daysLeft: Math.abs(diffDays)
  };
};

interface DashboardViewProps {
  policies: Policy[];
  userProfile: any;
  setUserProfile: (profile: any) => void;
  onAddPolicy: (policy: Policy) => void;
  onOpenChat: () => void;
  onLogout: () => void;
}

export function DashboardView({ policies, userProfile, setUserProfile, onAddPolicy, onOpenChat, onLogout }: DashboardViewProps) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedPolicy, setSelectedPolicy] = useState<Policy | null>(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [alerting, setAlerting] = useState(false);
  const fileInputRefAvatar = useRef<HTMLInputElement>(null);
  
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setUserProfile((prev: any) => ({ ...prev, photoURL: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setIsEditingProfile(false);
  };
  
  const handleAlertAgent = async () => {
    setAlerting(true);
    try {
      const res = await fetch('/api/send-alert', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: userProfile.name,
          phone: userProfile.phone,
          email: userProfile.email,
          policies: policies
        })
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        throw new Error(errorData?.error || 'Failed to send alert');
      }

      alert('Alert sent! Prathuish will contact you shortly.');
    } catch (err: any) {
      alert(err.message || 'Error sending alert.');
    } finally {
      setAlerting(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto flex flex-col w-full bg-mesh font-sans text-slate-900 relative z-0">
      {/* Background decoration */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-[#0a1275]/5 rounded-full blur-[120px] -z-10 mix-blend-multiply pointer-events-none"></div>
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-[#e30713]/5 rounded-full blur-[100px] -z-10 mix-blend-multiply pointer-events-none"></div>

      <header className="h-[72px] glass-panel border-b border-white/50 flex items-center px-4 sm:px-6 flex-shrink-0 z-20 sticky top-0">
        <button 
          onClick={onOpenChat}
          className="p-2 mr-3 text-slate-500 hover:text-slate-800 rounded-full hover:bg-slate-50 transition-colors"
          title="Back to Chat"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-3 min-w-0">
          <VipulLogo className="h-8 hidden sm:block" />
          <div className="flex flex-col justify-center">
            <span className="font-bold tracking-tight text-lg leading-none">
              <span className="text-[#0a1275]">My Profile & Policies</span>
            </span>
            <span className="text-[11px] text-slate-500 font-medium">Manage your details and documents</span>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 sm:p-6 max-w-5xl mx-auto w-full relative z-10">
        {/* Profile Card */}
        <div className="glass-panel rounded-3xl mb-8 overflow-hidden">
          <div className="bg-gradient-to-r from-[#0a1275]/5 to-[#e30713]/5 px-6 py-4 border-b border-white/50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative group cursor-pointer" onClick={() => fileInputRefAvatar.current?.click()}>
                <input type="file" ref={fileInputRefAvatar} onChange={handleAvatarChange} className="hidden" accept="image/*" />
                <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center border border-slate-200 shadow-sm text-slate-400 overflow-hidden relative">
                  {userProfile.photoURL ? (
                    <img src={userProfile.photoURL} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${userProfile.name || userProfile.email || 'avatar'}&backgroundColor=e2e8f0`} alt="Avatar" className="w-full h-full object-cover" />
                  )}
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Camera className="w-4 h-4 text-white" />
                  </div>
                </div>
              </div>
              <div>
                <h3 className="font-bold text-slate-800">{userProfile.name || 'Set your name'}</h3>
                <p className="text-xs font-semibold text-slate-500">{userProfile.email || 'Email not provided'}</p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setIsEditingProfile(!isEditingProfile)}
                className="px-4 py-2 bg-white text-sm font-semibold border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors shadow-sm text-slate-700"
              >
                {isEditingProfile ? 'Cancel' : 'Edit Profile'}
              </button>
              <button 
                onClick={onLogout}
                className="px-4 py-2 bg-red-50 text-red-600 hover:bg-red-100 text-sm font-semibold rounded-xl transition-colors flex items-center gap-2"
                title="Log Out"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
          
          {isEditingProfile && (
            <form onSubmit={handleSaveProfile} className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Full Name</label>
                  <input 
                    value={userProfile.name}
                    onChange={e => setUserProfile((prev: any) => ({...prev, name: e.target.value}))}
                    placeholder="Enter your full name"
                    className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Phone Number</label>
                  <input 
                    value={userProfile.phone}
                    onChange={e => setUserProfile((prev: any) => ({...prev, phone: e.target.value}))}
                    placeholder="Enter phone number"
                    className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Date of Birth</label>
                  <input 
                    type="date"
                    value={userProfile.dob}
                    onChange={e => setUserProfile((prev: any) => ({...prev, dob: e.target.value}))}
                    className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 outline-none text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button 
                  type="submit"
                  className="px-6 py-2.5 bg-[#0a1275] text-white rounded-xl text-sm font-semibold shadow-md active:scale-95 transition-all"
                >
                  Save Changes
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between mb-8 gap-4">
          <h2 className="text-2xl font-bold text-slate-800">My Policies</h2>
          <div className="flex items-center gap-3">
            <button 
              onClick={handleAlertAgent}
              disabled={alerting}
              className="flex items-center gap-2 bg-red-50 text-red-600 hover:bg-red-100 px-4 py-2 rounded-xl text-sm font-semibold shadow-sm transition-all active:scale-95 disabled:opacity-70 disabled:active:scale-100"
            >
              {alerting ? <Loader2 className="w-4 h-4 animate-spin" /> : <BellRing className="w-4 h-4" />}
              <span>SOS Alert</span>
            </button>
            <button 
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-xl text-sm font-semibold shadow-sm transition-all active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Add Policy</span>
            </button>
          </div>
        </div>

        {policies.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 glass-panel rounded-3xl border border-dashed border-slate-300/50 text-center relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-blue-100/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>
            <div className="w-16 h-16 bg-gradient-to-tr from-blue-100 to-indigo-50 text-blue-600 rounded-full flex items-center justify-center mb-4 shadow-sm border border-blue-100 relative z-10">
              <Shield className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-2 relative z-10">Welcome! Let's personalize your experience.</h3>
            <p className="text-sm text-slate-500 max-w-md mb-6 relative z-10">You can chat with VipulAssist right away, but we strongly recommend adding your insurance policy. Our AI can extract details instantly to give you highly personalized claims and policy assistance.</p>
            <div className="flex items-center justify-center gap-3 relative z-10">
              <button 
                onClick={() => setShowAddModal(true)}
                className="px-6 py-2.5 bg-gradient-to-br from-[#0a1275] to-[#1e2a9b] hover:from-[#0a1275] hover:to-[#0a1275] text-white rounded-xl text-sm font-semibold shadow-md active:scale-95 transition-all"
              >
                Add Your First Policy
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {policies.map((p, index) => {
              const expiryStatus = checkExpiry(p.expiryDate);
              return (
              <motion.div 
                key={p.id} 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ 
                  duration: 0.4,
                  delay: index * 0.1,
                  ease: [0.25, 0.1, 0.25, 1.0]
                }}
                whileHover={{ y: -4, transition: { duration: 0.2 } }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setSelectedPolicy(p)}
                className="glass-card p-6 rounded-3xl border border-white/60 hover:shadow-xl hover:shadow-[#0a1275]/5 hover:border-blue-200/50 transition-all group cursor-pointer relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-blue-100/40 to-transparent rounded-bl-full pointer-events-none"></div>
                {expiryStatus.expired ? (
                  <div className="absolute top-0 right-0 px-3 py-1.5 bg-red-500 text-white text-xs font-bold rounded-bl-xl rounded-tr-3xl flex items-center gap-1 shadow-md z-20">
                    <AlertCircle className="w-3.5 h-3.5" /> Expired
                  </div>
                ) : expiryStatus.expiringSoon ? (
                  <div className="absolute top-0 right-0 px-3 py-1.5 bg-amber-500 text-white text-xs font-bold rounded-bl-xl rounded-tr-3xl flex items-center gap-1 shadow-md z-20">
                    <Clock className="w-3.5 h-3.5" /> Expiring in {expiryStatus.daysLeft} {expiryStatus.daysLeft === 1 ? 'day' : 'days'}
                  </div>
                ) : null}
                <div className="flex items-start justify-between mb-5 relative z-10 mt-1">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0a1275] flex items-center justify-center">
                    <Shield className="w-5 h-5" />
                  </div>
                  <span className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-lg text-xs font-bold tracking-wide">
                    {p.policyType || 'General'}
                  </span>
                </div>
                <h4 className="text-lg font-bold text-slate-900 mb-1">{p.insurerName}</h4>
                <p className="text-sm text-slate-500 font-mono mb-4">{p.policyNumber}</p>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <Briefcase className="w-4 h-4 text-slate-400" />
                    <span>Sum: <span className="font-semibold text-slate-800">{p.sumInsured}</span></span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <span className="font-medium text-slate-400">Prem:</span>
                    <span className="font-semibold text-slate-800">{p.premium || 'N/A'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <Calendar className="w-4 h-4 text-slate-400" />
                    <span>Exp: <span className="font-semibold text-slate-800">{p.expiryDate}</span></span>
                  </div>
                </div>
                <div className="mt-5 pt-3 border-t border-slate-50 flex items-center justify-between text-[#0a1275] text-sm font-semibold opacity-0 group-hover:opacity-100 transition-opacity">
                  <span>View Details</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </motion.div>
              );
            })}
          </div>
        )}
      </main>

        <AnimatePresence>
      {showAddModal && (
        <AddPolicyModal 
          onClose={() => setShowAddModal(false)}
          onAdd={policy => {
            onAddPolicy(policy);
            setShowAddModal(false);
          }}
        />
      )}

      {selectedPolicy && (
        <PolicyDetailsModal policy={selectedPolicy} onClose={() => setSelectedPolicy(null)} />
      )}
      </AnimatePresence>
    </div>
  );
}

function PolicyDetailsModal({ policy, onClose }: { policy: Policy, onClose: () => void }) {
  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm" onClick={onClose}>
      <motion.div 
        initial={{ scale: 0.95, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 20 }}
        className="glass-panel w-full max-w-md max-h-[90vh] flex flex-col rounded-3xl overflow-hidden shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="p-4 sm:p-6 border-b border-white/50 flex items-center justify-between flex-shrink-0">
          <h3 className="text-xl font-bold text-slate-900">Policy Details</h3>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-50 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 sm:p-6 space-y-6 overflow-y-auto">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Insurer</span>
            <p className="text-lg font-bold text-slate-900 mt-1">{policy.insurerName}</p>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white/50 backdrop-blur-sm p-4 rounded-2xl border border-white/60">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Policy Type</span>
              <p className="text-sm font-bold text-slate-800 mt-1">{policy.policyType}</p>
            </div>
            <div className="bg-white/50 backdrop-blur-sm p-4 rounded-2xl border border-white/60">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Policy Number</span>
              <p className="text-sm font-mono font-bold text-slate-800 mt-1">{policy.policyNumber}</p>
            </div>
          </div>

          <div className="bg-white/50 backdrop-blur-sm p-4 rounded-2xl border border-white/60 space-y-3">
            <div className="flex justify-between items-center text-sm">
              <span className="text-slate-500 font-medium">Sum Insured</span>
              <span className="font-bold text-slate-900">{policy.sumInsured}</span>
            </div>
            <div className="w-full h-px bg-slate-200"></div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-slate-500 font-medium">Premium</span>
              <span className="font-bold text-slate-900">{policy.premium || 'N/A'}</span>
            </div>
            <div className="w-full h-px bg-slate-200"></div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-slate-500 font-medium">Expiry Date</span>
              <span className="font-bold text-slate-900">{policy.expiryDate}</span>
            </div>
          </div>

          <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100/50 flex gap-3 text-sm text-blue-800 leading-relaxed">
            <Shield className="w-5 h-5 flex-shrink-0 text-blue-600 mt-0.5" />
            <p>This policy is linked to your account. You can discuss its coverage, claims, and network hospitals securely with VipulAssist.</p>
          </div>
        </div>
        <div className="p-4 sm:p-6 pt-0 sm:pt-0 flex-shrink-0">
          <button onClick={onClose} className="w-full py-3 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 rounded-xl font-semibold transition-colors shadow-sm">
            Close Summary
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function AddPolicyModal({ onClose, onAdd }: { onClose: () => void, onAdd: (p: Policy) => void }) {
  const [tab, setTab] = useState<'upload'|'manual'>('upload');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Check type roughly (image or pdf)
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      setErrorMsg('Please upload a PDF or image file.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64Data = (reader.result as string).split(',')[1];
        
        try {
          const res = await fetch('/api/extract-policy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              inlineData: {
                data: base64Data,
                mimeType: file.type
              }
            })
          });

          if (!res.ok) throw new Error('Failed to extract data');
          const data = await res.json();
          
          onAdd({
            id: Date.now().toString(),
            policyNumber: data.policyNumber || 'N/A',
            insurerName: data.insurerName || 'Unknown Insurer',
            policyType: data.policyType || 'Unknown',
            sumInsured: data.sumInsured || 'Unknown',
            expiryDate: data.expiryDate || 'Unknown',
            premium: data.premium || 'Unknown',
            extraDetails: data.extraDetails || ''
          });
        } catch (err: any) {
          setErrorMsg('AI Extraction failed. Please try manual entry.');
        } finally {
          setLoading(false);
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setErrorMsg('Error reading file');
      setLoading(false);
    }
  };

  const handleManual = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    onAdd({
      id: Date.now().toString(),
      policyNumber: fd.get('policyNumber') as string,
      insurerName: fd.get('insurerName') as string,
      policyType: fd.get('policyType') as string,
      sumInsured: fd.get('sumInsured') as string,
      expiryDate: fd.get('expiryDate') as string,
      premium: fd.get('premium') as string || 'Unknown',
      extraDetails: '',
    });
  };

  const handleGmailImport = async () => {
    setErrorMsg('');
    try {
      let token = getAccessToken();
      if (!token) {
        const res = await googleSignIn();
        if (res) token = res.accessToken;
      }
      if (!token) throw new Error('Authentication with Google failed.');

      setLoading(true);

      const res = await fetch('/api/scan-gmail', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to scan Gmail');
      }

      const data = await res.json();
      if (data.policies && data.policies.length > 0) {
        for (const policy of data.policies) {
          onAdd(policy);
        }
        alert(`Successfully imported ${data.policies.length} policies from Gmail!`);
      } else {
        setErrorMsg('No policies found in your recent emails.');
      }
    } catch (err: any) {
      console.error(err);
      if (err?.code === 'auth/popup-closed-by-user') {
        setErrorMsg('Sign in canceled. If the popup closed automatically, your browser may be blocking cross-origin popups. Please try opening the app in a new tab.');
      } else {
        setErrorMsg(err.message || 'Error connecting to Gmail.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      <motion.div 
        initial={{ scale: 0.95, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 20 }}
      className="glass-panel w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl relative flex flex-col max-h-[90vh]">
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-white/40 to-transparent pointer-events-none"></div>
        <div className="p-4 sm:p-6 border-b border-white/50 flex items-center justify-between relative z-10 flex-shrink-0">
          <h3 className="text-xl font-bold text-slate-900">Add New Policy</h3>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-50 transition-colors">
            ✕
          </button>
        </div>

        <div className="flex border-b border-white/50 relative z-10 flex-shrink-0">
          <button 
            className={`flex-1 py-3 text-sm font-semibold transition-colors ${tab === 'upload' ? 'text-[#0a1275] border-b-2 border-[#0a1275]' : 'text-slate-500 hover:text-slate-700'}`}
            onClick={() => setTab('upload')}
          >
            AI Scanner
          </button>
          <button 
            className={`flex-1 py-3 text-sm font-semibold transition-colors ${tab === 'manual' ? 'text-[#0a1275] border-b-2 border-[#0a1275]' : 'text-slate-500 hover:text-slate-700'}`}
            onClick={() => setTab('manual')}
          >
            Manual Entry
          </button>
        </div>

        <div className="p-4 sm:p-6 relative z-10 overflow-y-auto">
          {tab === 'upload' && (
            <div className="text-center">
              <input 
                type="file" 
                accept="image/*,application/pdf"
                className="hidden" 
                ref={fileInputRef} 
                onChange={handleUpload} 
              />
              {loading ? (
                <div className="py-12 flex flex-col items-center">
                  <Loader2 className="w-10 h-10 animate-spin text-[#0a1275] mb-4" />
                  <p className="text-sm font-medium text-slate-600">Extracting policy details with Gemini AI...</p>
                </div>
              ) : (
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="py-12 px-6 border-2 border-dashed border-blue-200/60 bg-blue-50/40 backdrop-blur-sm rounded-2xl cursor-pointer hover:bg-blue-50/80 transition-colors group"
                >
                  <UploadCloud className="w-12 h-12 text-blue-500 mx-auto mb-4 group-hover:scale-110 transition-transform" />
                  <p className="text-base font-bold text-slate-700 mb-1">Click to upload document</p>
                  <p className="text-sm text-slate-500">PDF or Image (JPG, PNG)</p>
                </div>
              )}
              {errorMsg && <p className="text-red-500 text-sm mt-4 font-medium">{errorMsg}</p>}
            </div>
          )}

          {tab === 'gmail' && (
            <div className="text-center py-8">
              {loading ? (
                <div className="flex flex-col items-center">
                  <Loader2 className="w-10 h-10 animate-spin text-[#0a1275] mb-4" />
                  <p className="text-sm font-medium text-slate-600">Scanning recent emails for policy documents...</p>
                  <p className="text-xs text-slate-400 mt-2 text-center max-w-xs">This may take a moment while our AI analyzes your inbox.</p>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mb-4">
                    <Mail className="w-8 h-8 text-red-500" />
                  </div>
                  <h4 className="text-lg font-bold text-slate-800 mb-2">Connect your Gmail</h4>
                  <p className="text-sm text-slate-500 mb-6 max-w-sm">We'll scan your recent emails for insurance policy documents and automatically extract your details.</p>
                  <button 
                    onClick={handleGmailImport}
                    className="px-6 py-2.5 bg-gradient-to-br from-[#0a1275] to-[#1e2a9b] text-white rounded-xl text-sm font-semibold shadow-md active:scale-95 transition-all flex items-center gap-2"
                  >
                    <Mail className="w-4 h-4" />
                    Scan My Inbox
                  </button>
                  {errorMsg && <p className="text-red-500 text-sm mt-6 font-medium">{errorMsg}</p>}
                </div>
              )}
            </div>
          )}

          {tab === 'manual' && (
            <form onSubmit={handleManual} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Insurer Name</label>
                  <input name="insurerName" required className="w-full px-3 py-2 bg-white/60 backdrop-blur-sm border border-white/60 rounded-xl focus:bg-white/90 focus:ring-2 focus:ring-[#0a1275]/20 outline-none text-sm" placeholder="e.g. HDFC Ergo" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Policy Type</label>
                  <input name="policyType" required className="w-full px-3 py-2 bg-white/60 backdrop-blur-sm border border-white/60 rounded-xl focus:bg-white/90 focus:ring-2 focus:ring-[#0a1275]/20 outline-none text-sm" placeholder="e.g. Health" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Policy Number</label>
                <input name="policyNumber" required className="w-full px-3 py-2 bg-white/60 backdrop-blur-sm border border-white/60 rounded-xl focus:bg-white/90 focus:ring-2 focus:ring-[#0a1275]/20 outline-none text-sm font-mono" placeholder="XYZ123456" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Sum Insured</label>
                  <input name="sumInsured" className="w-full px-3 py-2 bg-white/60 backdrop-blur-sm border border-white/60 rounded-xl focus:bg-white/90 focus:ring-2 focus:ring-[#0a1275]/20 outline-none text-sm" placeholder="e.g. ₹5,00,000" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Premium</label>
                  <input name="premium" className="w-full px-3 py-2 bg-white/60 backdrop-blur-sm border border-white/60 rounded-xl focus:bg-white/90 focus:ring-2 focus:ring-[#0a1275]/20 outline-none text-sm" placeholder="e.g. ₹15,000" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Expiry Date</label>
                  <input name="expiryDate" type="date" className="w-full px-3 py-2 bg-white/60 backdrop-blur-sm border border-white/60 rounded-xl focus:bg-white/90 focus:ring-2 focus:ring-[#0a1275]/20 outline-none text-sm" />
                </div>
              </div>
              <div className="pt-2">
                <button type="submit" className="w-full py-3 px-4 bg-gradient-to-br from-[#0a1275] to-[#1e2a9b] text-white rounded-xl font-semibold shadow-md active:scale-[0.98] transition-all">
                  Save Policy
                </button>
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
