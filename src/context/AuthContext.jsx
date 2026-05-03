import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../services/supabaseClient';

const AuthContext = createContext();

export function AuthProvider({ children }) {
    const [currentUser, setCurrentUser] = useState(null);
    const [loading, setLoading] = useState(true);

    const mapUser = (user) => {
        if (!user) return null;
        return {
            ...user,
            ...user.user_metadata,
        };
    };

    useEffect(() => {
        // Get initial session
        supabase.auth.getSession().then(({ data: { session } }) => {
            if (session?.user) {
                refreshUser();
            } else {
                setLoading(false);
            }
        });

        // Listen for auth changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            if (session?.user) {
                // Profile yoxlamasını lock-dan kənarda asinxron icra et
                setTimeout(async () => {
                    if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
                        const { data: profile } = await supabase
                            .from('profiles')
                            .select('id')
                            .eq('id', session.user.id)
                            .single();

                        if (!profile) {
                            const mappedUser = mapUser(session.user);
                            const newUserProfile = {
                                id: mappedUser.id,
                                email: mappedUser.email,
                                name: mappedUser.name || mappedUser.full_name || 'İstifadəçi',
                                university: '',
                                field: '',
                                level: 'Başlanğıc',
                                bio: '',
                                grad: 'from-brand-500 to-purple-500',
                                skills: [],
                                links: [],
                                views: 0,
                                followers: [],
                                following: [],
                                verified: false,
                                createdAt: Date.now()
                            };
                            await supabase.from('profiles').insert([newUserProfile]);
                        }
                    }
                    await refreshUser();
                }, 0);
            } else {
                setCurrentUser(null);
                setLoading(false);
            }
        });

        return () => subscription.unsubscribe();
    }, []);

    const login = async (email, password) => {
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
        });

        if (error) {
            return { success: false, message: error.message };
        }
        return { success: true, user: mapUser(data.user) };
    };

    const signInWithGoogle = async () => {
        const { data, error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: window.location.origin
            }
        });

        if (error) {
            return { success: false, message: error.message };
        }
        return { success: true, data };
    };

    const register = async (email, password, additionalData) => {
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: additionalData
            }
        });

        if (error) {
            return { success: false, message: error.message };
        }
        
        const mappedUser = mapUser(data.user);
        
        const newUserProfile = {
            id: mappedUser.id,
            email: mappedUser.email,
            name: mappedUser.name || 'İstifadəçi',
            university: mappedUser.university || '',
            field: mappedUser.field || '',
            level: mappedUser.level || 'Başlanğıc',
            bio: '',
            grad: 'from-brand-500 to-purple-500',
            skills: [],
            links: [],
            views: 0,
            followers: [],
            following: [],
            verified: false,
            createdAt: Date.now()
        };

        // Supabase profiles cədvəlinə əlavə edirik (qlobal olması üçün)
        try {
            await supabase.from('profiles').insert([newUserProfile]);
        } catch (err) {
            console.error('Supabase profile insert error:', err);
        }

        // Yerli testlər üçün də localStorage-a əlavə edirik
        try {
            const users = JSON.parse(localStorage.getItem('lu_users')) || [];
            if (!users.find(u => u.id === mappedUser.id)) {
                users.push(newUserProfile);
                localStorage.setItem('lu_users', JSON.stringify(users));
            }
        } catch (err) {
            console.error('LocalStorage update error:', err);
        }

        return { success: true, user: mappedUser };
    };

    const verifyOtp = async (email, token) => {
        const { data, error } = await supabase.auth.verifyOtp({
            email,
            token,
            type: 'signup'
        });

        if (error) {
            return { success: false, message: error.message };
        }
        
        await refreshUser();
        return { success: true, user: mapUser(data.user) };
    };

    const logout = async () => {
        setCurrentUser(null);
        sessionStorage.removeItem('currentRoute');
        sessionStorage.removeItem('routeParams');
        try {
            await supabase.auth.signOut();
        } catch (error) {
            console.error("Logout error:", error);
        }
    };

    const refreshUser = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            setCurrentUser(null);
            return;
        }

        // Fetch profile data from profiles table
        let profileData = null;
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', user.id)
                .single();
            
            if (!error && data) {
                profileData = data;
            }
        } catch (err) {
            console.error('Profile fetch error:', err);
        }

        // Merge auth metadata and profile data
        const authUser = mapUser(user);
        const mergedUser = profileData 
            ? { ...authUser, ...profileData }
            : authUser;
        
        setCurrentUser(mergedUser);
        setLoading(false);
    };

    return (
        <AuthContext.Provider value={{ currentUser, setCurrentUser, login, signInWithGoogle, register, verifyOtp, logout, refreshUser, loading }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
