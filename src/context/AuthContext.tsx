import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testConnection,
} from '../lib/firebase';
import { UserAccount, UserPrivateInfo, UserRole } from '../types/domain';

interface AuthContextValue {
  firebaseUser: User | null;
  account: UserAccount | null;
  privateInfo: UserPrivateInfo | null;
  authReady: boolean;
  authError: string | null;
  clearAuthError: () => void;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string, phone?: string, birthYear?: number) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  changePassword: (newPassword: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshVerification: () => Promise<boolean>;
  verifyCustomerAge: (birthYear: number) => Promise<void>;
  logout: () => Promise<void>;
  role: UserRole;
  isStaffOrAbove: boolean;
  isManagerOrAbove: boolean;
  isSuperAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    testConnection();
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setAccount(null);
        setPrivateInfo(null);
        setAuthReady(true);
        return;
      }

      if (!user.emailVerified) {
        setAccount(null);
        setPrivateInfo(null);
        setAuthReady(true);
        return;
      }

      try {
        await syncUserProfile(user);
      } catch (err) {
        console.error('Error syncing user profile:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  async function syncUserProfile(user: User) {
    const userRef = doc(db, 'users', user.uid);
    const privRef = doc(db, 'users', user.uid, 'private', 'info');
    let accountSnap;

    try {
      accountSnap = await getDoc(userRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
    }

    const isBootstrap =
      user.emailVerified && user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

    if (!accountSnap.exists()) {
      const assignedRole: UserRole = isBootstrap ? 'SUPER_ADMIN' : 'CUSTOMER';
      const newAccount: UserAccount = {
        uid: user.uid,
        displayName: user.displayName || user.email?.split('@')[0] || '24x7 Guest',
        role: assignedRole,
        membershipLevel: isBootstrap ? 'Black Obsidian' : 'Bronze',
        loyaltyPoints: 0,
        ageVerified: isBootstrap,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(userRef, newAccount);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`);
      }

      const newPrivate: UserPrivateInfo = {
        uid: user.uid,
        email: user.email || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(privRef, newPrivate);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/private/info`);
      }

      // Initialize CRM profile doc cleanly for customer tracking
      try {
        await setDoc(doc(db, 'customers', user.uid), {
          uid: user.uid,
          fullName: newAccount.displayName,
          segment: 'New',
          membershipLevel: newAccount.membershipLevel,
          loyaltyPoints: 0,
          visitCount: 0,
          totalSpend: 0,
          preferences: 'Evening Lounge Seating',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking if CRM already initialized
      }

      setAccount(newAccount);
      setPrivateInfo(newPrivate);
    } else {
      const data = accountSnap.data() as UserAccount;
      if (isBootstrap && data.role !== 'SUPER_ADMIN') {
        await updateDoc(userRef, { role: 'SUPER_ADMIN', updatedAt: serverTimestamp() });
        data.role = 'SUPER_ADMIN';
      }
      setAccount(data);

      try {
        const privSnap = await getDoc(privRef);
        if (privSnap.exists()) {
          setPrivateInfo(privSnap.data() as UserPrivateInfo);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}/private/info`);
      }
    }
  }

  function mapAuthError(err: unknown): string {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed') {
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication > Sign-in method). You can sign in immediately with Google, or enable Email/Password in Firebase Console.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Sign-in popup was closed before completion.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Invalid email or password. Please verify your credentials or reset your password.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'An account with this email already exists. Try signing in or resetting your password.';
    }
    if (code === 'auth/weak-password') {
      return 'Please choose a stronger password (at least 6 characters).';
    }
    if (code === 'auth/requires-recent-login') {
      return 'For security, please sign out and sign back in before changing your password.';
    }
    return err instanceof Error ? err.message : 'Authentication error occurred.';
  }

  const loginWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(mapAuthError(err));
      throw err;
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setAuthError(mapAuthError(err));
      throw err;
    }
  };

  const registerWithEmail = async (
    name: string,
    email: string,
    password: string,
    phone?: string,
    birthYear?: number
  ) => {
    setAuthError(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: name.trim() });
      await sendEmailVerification(cred.user);
      // Persist intended birthYear/phone locally until email verification completes
      if (phone || birthYear) {
        sessionStorage.setItem(
          `pending_profile_${cred.user.uid}`,
          JSON.stringify({ phone, birthYear })
        );
      }
    } catch (err) {
      setAuthError(mapAuthError(err));
      throw err;
    }
  };

  const sendResetEmail = async (email: string) => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      setAuthError(mapAuthError(err));
      throw err;
    }
  };

  const changePassword = async (newPassword: string) => {
    if (!auth.currentUser) throw new Error('No active user session.');
    setAuthError(null);
    try {
      await updatePassword(auth.currentUser, newPassword);
    } catch (err) {
      setAuthError(mapAuthError(err));
      throw err;
    }
  };

  const resendVerification = async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  };

  const refreshVerification = async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    if (refreshed.emailVerified) {
      setFirebaseUser({ ...refreshed } as User);
      await syncUserProfile(refreshed);
      const pendingRaw = sessionStorage.getItem(`pending_profile_${refreshed.uid}`);
      if (pendingRaw) {
        try {
          const pending = JSON.parse(pendingRaw) as { phone?: string; birthYear?: number };
          if (pending.birthYear) {
            const age = new Date().getFullYear() - pending.birthYear;
            await updateDoc(doc(db, 'users', refreshed.uid), {
              birthYear: pending.birthYear,
              ageVerified: age >= 21,
              updatedAt: serverTimestamp(),
            });
          }
          if (pending.phone) {
            await updateDoc(doc(db, 'users', refreshed.uid, 'private', 'info'), {
              phone: pending.phone,
              updatedAt: serverTimestamp(),
            });
          }
        } catch {
          // ignore
        }
        sessionStorage.removeItem(`pending_profile_${refreshed.uid}`);
      }
      return true;
    }
    return false;
  };

  const verifyCustomerAge = async (birthYear: number) => {
    if (!auth.currentUser || !account) return;
    const currentYear = new Date().getFullYear();
    const age = currentYear - birthYear;
    const isVerifiedAge = age >= 21;
    const userRef = doc(db, 'users', auth.currentUser.uid);
    try {
      await updateDoc(userRef, {
        birthYear,
        ageVerified: isVerifiedAge,
        updatedAt: serverTimestamp(),
      });
      setAccount({ ...account, birthYear, ageVerified: isVerifiedAge });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
    }
  };

  const logout = async () => {
    await signOut(auth);
    setAccount(null);
    setPrivateInfo(null);
  };

  const role: UserRole =
    firebaseUser?.emailVerified &&
    firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
      ? 'SUPER_ADMIN'
      : account?.role || 'CUSTOMER';

  const isSuperAdmin = role === 'SUPER_ADMIN';
  const isManagerOrAbove = isSuperAdmin || role === 'MANAGER';
  const isStaffOrAbove = isManagerOrAbove || role === 'STAFF';

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        account,
        privateInfo,
        authReady,
        authError,
        clearAuthError: () => setAuthError(null),
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        sendResetEmail,
        changePassword,
        resendVerification,
        refreshVerification,
        verifyCustomerAge,
        logout,
        role,
        isStaffOrAbove,
        isManagerOrAbove,
        isSuperAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
