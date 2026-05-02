import React, { useState, useEffect } from 'react';
import { supabase } from './services/supabaseClient';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Navbar from './components/layout/Navbar';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Discover from './pages/Discover';
import Profile from './pages/Profile';
import Messages from './pages/Messages';
import Notifications from './pages/Notifications';
import NewPostModal from './components/feed/NewPostModal';
import OnboardingModal from './components/onboarding/OnboardingModal';
import NewProject from './pages/NewProject';
import ForgotPassword from './pages/ForgotPassword';
import Settings from './pages/Settings';

// Əsas naviqasiya səhifələri — bunlarda geri düyməsi görünmür
const MAIN_ROUTES = ['dashboard', 'discover', 'messages', 'notifications', 'landing', 'login', 'register', 'forgot-password'];

function AppContent() {
    const { currentUser, loading, setCurrentUser } = useAuth();
    
    // Login olandan sonra profiles cədvəlindən məlumatları çək və currentUser-ə əlavə et
    useEffect(() => {
        if (!currentUser?.id) return;
        
        const loadProfile = async () => {
            try {
                const { data, error } = await supabase
                    .from('profiles')
                    .select('*')
                    .eq('id', currentUser.id)
                    .single();
                    
                if (error && error.code === 'PGRST116') {
                    console.log("Profil tapılmadı, yenisi yaradılır...");
                    const localUsers = JSON.parse(localStorage.getItem('lu_users')) || [];
                    const localUser = localUsers.find(u => u.id === currentUser.id);
                    
                    const newProfile = localUser || {
                        id: currentUser.id,
                        email: currentUser.email || '',
                        name: currentUser.user_metadata?.name || 'İstifadəçi',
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
                    
                    await supabase.from('profiles').insert([newProfile]);
                    setCurrentUser(prev => ({ ...prev, ...newProfile }));
                    return;
                } else if (error) {
                    throw error;
                }
                
                if (data) {
                    console.log("LOAD_PROFILE_DATA:", data.following);
                    // currentUser-ə profil məlumatlarını əlavə et
                    setCurrentUser(prev => ({ ...prev, ...data }));
                    
                    // localStorage-ı da yenilə
                    const localUsers = JSON.parse(localStorage.getItem('lu_users')) || [];
                    const localUsersMap = new Map(localUsers.map(u => [u.id, u]));
                    localUsersMap.set(data.id, { ...localUsersMap.get(data.id), ...data });
                    localStorage.setItem('lu_users', JSON.stringify(Array.from(localUsersMap.values())));
                }
            } catch (err) {
                console.error("Profil yüklənərkən xəta:", err);
            }
        };
        loadProfile();

        // Bütün profilləri də yüklə (başqalarının məlumatları üçün)
        const fetchAllProfiles = async () => {
            try {
                const { data, error } = await supabase.from('profiles').select('*');
                if (error) throw error;
                if (data && data.length > 0) {
                    const localUsers = JSON.parse(localStorage.getItem('lu_users')) || [];
                    const localUsersMap = new Map(localUsers.map(u => [u.id, u]));
                    data.forEach(profile => {
                        localUsersMap.set(profile.id, { ...localUsersMap.get(profile.id), ...profile });
                    });
                    localStorage.setItem('lu_users', JSON.stringify(Array.from(localUsersMap.values())));
                }
            } catch (err) {
                console.error("Profillər yüklənərkən xəta:", err);
            }
        };
        fetchAllProfiles();
    }, [currentUser?.id]);

    const [currentRoute, setCurrentRoute] = useState(() => {
        const saved = sessionStorage.getItem('currentRoute');
        if (saved) return saved;
        return currentUser ? 'dashboard' : 'landing';
    });
    const [routeParams, setRouteParams] = useState(() => {
        const saved = sessionStorage.getItem('routeParams');
        return saved ? JSON.parse(saved) : {};
    });
    const [prevRoute, setPrevRoute] = useState(null);
    const [prevParams, setPrevParams] = useState({});
    const [showOnboarding, setShowOnboarding] = useState(false);
    const [dashboardRefreshKey, setDashboardRefreshKey] = useState(0);

    const handleNavigate = (route, params = {}, clearHistory = false) => {
        if (clearHistory) {
            setPrevRoute(null);
            setPrevParams({});
        } else if (route !== currentRoute || JSON.stringify(params) !== JSON.stringify(routeParams)) {
            // Yalnız əsas olmayan səhifədən gəlirsə prev saxla
            if (!MAIN_ROUTES.includes(currentRoute)) {
                setPrevRoute(currentRoute);
                setPrevParams(routeParams);
            } else if (!MAIN_ROUTES.includes(route)) {
                // Əsas səhifədən alt səhifəyə keçirsə prev saxla
                setPrevRoute(currentRoute);
                setPrevParams(routeParams);
            } else {
                // Əsas səhifədən əsas səhifəyə keçirsə prev sıfırla
                setPrevRoute(null);
                setPrevParams({});
            }
        }

        setCurrentRoute(route);
        setRouteParams(params);
        sessionStorage.setItem('currentRoute', route);
        sessionStorage.setItem('routeParams', JSON.stringify(params));
    };

    const handleBack = () => {
        if (!prevRoute) return;
        const backRoute = prevRoute;
        const backParams = prevParams;
        setPrevRoute(null);
        setPrevParams({});
        setCurrentRoute(backRoute);
        setRouteParams(backParams);
        sessionStorage.setItem('currentRoute', backRoute);
        sessionStorage.setItem('routeParams', JSON.stringify(backParams));
    };

    // Geri düyməsi yalnız alt səhifələrdə görünsün
    // Profile xüsusi hal: öz profilindəsə göstərmə, başqasının profilindəsə göstər
    const isOwnProfile = currentRoute === 'profile' && (!routeParams?.userId || routeParams?.userId === currentUser?.id);
    const canGoBack = !MAIN_ROUTES.includes(currentRoute) && !!prevRoute && !isOwnProfile;

    if (loading) return null;

    // Route logic
    const renderPage = () => {
        if (!currentUser && currentRoute !== 'login' && currentRoute !== 'register' && currentRoute !== 'forgot-password') {
            return <Landing onNavigate={handleNavigate} />;
        }

        switch (currentRoute) {
            case 'landing': return <Landing onNavigate={handleNavigate} />;
            case 'login': return <Login onNavigate={handleNavigate} />;
            case 'register': return (
                <Register
                    onNavigate={handleNavigate}
                    onRegisterDone={() => setShowOnboarding(true)}
                />
            );
            case 'dashboard': return <Dashboard key={dashboardRefreshKey} onNavigate={handleNavigate} />;
            case 'discover': return <Discover onNavigate={handleNavigate} />;
            case 'profile': return <Profile onNavigate={handleNavigate} params={routeParams} />;
            case 'messages': return <Messages onNavigate={handleNavigate} params={routeParams} />;
            case 'notifications': return <Notifications onNavigate={handleNavigate} />;
            case 'new-project': return <NewProject onNavigate={handleNavigate} params={routeParams} />;
            case 'forgot-password': return <ForgotPassword onNavigate={handleNavigate} />;
            case 'settings': return <Settings onNavigate={handleNavigate} />;
            case 'new-post': return (
                <>
                    <Dashboard key={dashboardRefreshKey} onNavigate={handleNavigate} />
                    <NewPostModal 
                        onClose={() => handleNavigate('dashboard')} 
                        onPostCreated={() => {
                            setDashboardRefreshKey(prev => prev + 1);
                            handleNavigate('dashboard');
                        }} 
                    />
                </>
            );
            default: return <Landing onNavigate={handleNavigate} />;
        }
    };

    return (
        <div className="min-h-screen" style={(!currentUser || currentRoute === 'landing') ? { background: '#050505' } : {}}>
            <Navbar 
                onNavigate={handleNavigate} 
                currentRoute={currentRoute} 
                canGoBack={canGoBack} 
                onBack={handleBack} 
            />
            <main className="pt-20 pb-24 md:pb-8">
                {renderPage()}
            </main>
            {showOnboarding && (
                <OnboardingModal onDone={() => {
                    setShowOnboarding(false);
                    handleNavigate('dashboard');
                }} />
            )}
        </div>
    );
}

function App() {
    return (
        <AuthProvider>
            <ThemeProvider>
                <AppContent />
            </ThemeProvider>
        </AuthProvider>
    );
}

export default App;
