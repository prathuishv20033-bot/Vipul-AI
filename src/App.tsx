/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { AppState, Policy } from "./types";
import { LoginView } from "./components/LoginView";
import { DashboardView } from "./components/DashboardView";
import { ChatView } from "./components/ChatView";
import { auth, db } from "./lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { collection, doc, onSnapshot, setDoc, query, where, serverTimestamp } from "firebase/firestore";
import { AnimatePresence, motion } from "motion/react";

export default function App() {
  const [appState, setAppState] = useState<AppState>("login");
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [isGuest, setIsGuest] = useState(false);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(auth.currentUser);

  const [userProfile, setUserProfile] = useState({
    name: auth.currentUser?.displayName || '',
    email: auth.currentUser?.email || '',
    phone: auth.currentUser?.phoneNumber || '',
    dob: '',
    photoURL: auth.currentUser?.photoURL || '',
  });

  useEffect(() => {
    let hasLoaded = false;
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      hasLoaded = true;
      setLoading(false);
      setUser(currentUser);
      if (currentUser) {
        setIsGuest(false);
        setUserProfile({
          name: currentUser.displayName || '',
          email: currentUser.email || '',
          phone: currentUser.phoneNumber || '',
          dob: '',
          photoURL: currentUser.photoURL || '',
        });
        setAppState("chat"); // Directly to chat after login
      }
    });
    
    const timeout = setTimeout(() => {
      if (!hasLoaded) {
        console.warn("Auth state took too long. Forcing loading false.");
        setLoading(false);
      }
    }, 2000);
    
    return () => {
      unsubscribe();
      clearTimeout(timeout);
    };
  }, [isGuest]);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "policies"), where("userId", "==", user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedPolicies: Policy[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        fetchedPolicies.push({
          id: docSnap.id,
          policyNumber: data.policyNumber,
          insurerName: data.insurerName,
          policyType: data.policyType,
          sumInsured: data.sumInsured,
          expiryDate: data.expiryDate,
        });
      });
      setPolicies(fetchedPolicies);
    }, (error) => {
      console.error("Firestore Error: ", error);
    });
    return () => unsubscribe();
  }, [auth.currentUser]);

  const handleLogin = (guest: boolean) => {
    setIsGuest(guest);
    setAppState("chat");
  };

  const handleAddPolicy = async (newPolicy: Policy) => {
    if (auth.currentUser) {
      const docRef = doc(db, "policies", newPolicy.id);
      await setDoc(docRef, {
        userId: auth.currentUser.uid,
        policyNumber: newPolicy.policyNumber,
        insurerName: newPolicy.insurerName,
        policyType: newPolicy.policyType,
        sumInsured: newPolicy.sumInsured,
        expiryDate: newPolicy.expiryDate,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      setPolicies((prev) => [...prev, newPolicy]);
    }
  };

  const handleLogout = async () => {
    await auth.signOut();
    setPolicies([]);
    setIsGuest(false);
    setAppState("login");
  };

  if (loading) {
    return <div className="h-full flex items-center justify-center bg-[#f8fafc]">Loading...</div>;
  }

  const pageVariants = {
    initial: { opacity: 0, y: 20 },
    in: { opacity: 1, y: 0 },
    out: { opacity: 0, y: -20 }
  };

  const pageTransition = {
    type: "tween",
    ease: "anticipate",
    duration: 0.5
  };

  return (
    <AnimatePresence mode="wait">
      {appState === "login" && (
        <motion.div
          key="login"
          initial="initial"
          animate="in"
          exit="out"
          variants={pageVariants}
          transition={pageTransition}
          className="h-full w-full"
        >
          <LoginView onLogin={handleLogin} />
        </motion.div>
      )}

      {appState === "dashboard" && (
        <motion.div
          key="dashboard"
          initial="initial"
          animate="in"
          exit="out"
          variants={pageVariants}
          transition={pageTransition}
          className="h-full w-full"
        >
          <DashboardView
            policies={policies}
            userProfile={userProfile}
            setUserProfile={setUserProfile}
            onAddPolicy={handleAddPolicy}
            onOpenChat={() => setAppState("chat")}
            onLogout={handleLogout}
          />
        </motion.div>
      )}

      {appState === "chat" && (
        <motion.div
          key="chat"
          initial="initial"
          animate="in"
          exit="out"
          variants={pageVariants}
          transition={pageTransition}
          className="h-full w-full"
        >
          <ChatView
            policies={policies}
            userProfile={userProfile}
            onOpenProfile={() => setAppState("dashboard")}
            onLogout={handleLogout}
            isGuest={isGuest}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

