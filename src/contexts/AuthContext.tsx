import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { account, ID } from '../lib/appwrite';
import type { Models } from 'appwrite';

interface AuthContextType {
    user: Models.User<Models.Preferences> | null;
    session: Models.Session | null;
    isLoading: boolean;
    login: (email: string, password: string) => Promise<void>;
    register: (email: string, password: string, name: string) => Promise<void>;
    logout: () => Promise<void>;
    getSessionToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<Models.User<Models.Preferences> | null>(null);
    const [session, setSession] = useState<Models.Session | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        checkAuth();
    }, []);

    async function checkAuth() {
        try {
            const currentUser = await account.get();
            const currentSession = await account.getSession('current');
            setUser(currentUser);
            setSession(currentSession);
        } catch {
            setUser(null);
            setSession(null);
        } finally {
            setIsLoading(false);
        }
    }

    async function login(email: string, password: string) {
        const newSession = await account.createEmailPasswordSession(email, password);
        setSession(newSession);
        const currentUser = await account.get();
        setUser(currentUser);
    }

    async function register(email: string, password: string, name: string) {
        await account.create(ID.unique(), email, password, name);
        await login(email, password);
    }

    async function logout() {
        await account.deleteSession('current');
        setUser(null);
        setSession(null);
    }

    async function getSessionToken(): Promise<string | null> {
        if (!session) return null;
        try {
            // Create a JWT for API authentication
            const jwt = await account.createJWT();
            return jwt.jwt;
        } catch {
            return session.$id;
        }
    }

    return (
        <AuthContext.Provider
            value={{ user, session, isLoading, login, register, logout, getSessionToken }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
