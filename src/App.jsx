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
import LoadingSpinner from './components/common/LoadingSpinner';

// Əsas naviqasiya səhifələri — bunlarda geri düyməsi görünmür
const MAIN_ROUTES = ['dashboard', 'discover', 'messages', 'notifications', 'landing', 'login', 'register', 'forgot-password'];

// Geri düyməsinin görünməli olduğu ikinci dərəcəli səhifələr
const SECONDARY_ROUTES = ['profile', 'settings', 'new-project', 'new-post', 'notifications'];

function AppContent() {
    const { currentUser, loading, setCurrentUser } = useAuth();

    const [currentRoute, setCurrentRoute] = useState(() => {
        const saved = sessionStorage.getItem('currentRoute');
        if (saved) return saved;
        return currentUser ? 'dashboard' : 'landing';
    });
    const [routeParams, setRouteParams] = useState(() => {
        const saved = sessionStorage.getItem('routeParams');
        return saved ? JSON.parse(saved) : {};
    });
    const [dashboardRefreshKey, setDashboardRefreshKey] = useState(0);
    const [historyStack, setHistoryStack] = useState([]);
    const [showOnboarding, setShowOnboarding] = useState(false);
    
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

    // Avtomatik yönləndirmə: İstifadəçi daxil olubsa və login/landing səhifəsindədirsə, Dashboard-a göndər
    useEffect(() => {
        const authRoutes = ['login', 'register', 'landing', 'forgot-password'];
        if (currentUser && authRoutes.includes(currentRoute)) {
            setCurrentRoute('dashboard');
            sessionStorage.setItem('currentRoute', 'dashboard');
        }
    }, [currentUser, currentRoute]);

    const handleNavigate = (route, params = {}, clearHistory = false) => {
        if (clearHistory) {
            // Əsas nav keçidlərində tarixi sıfırla
            setHistoryStack([]);
        } else {
            const isGoingToSecondary = SECONDARY_ROUTES.includes(route);
            const isSameRoute = route === currentRoute && JSON.stringify(params) === JSON.stringify(routeParams);
            
            if (isGoingToSecondary && !isSameRoute) {
                // İkinci dərəcəli səhifəyə gedəndə cari mövqeyi stack-ə əlavə et
                setHistoryStack(prev => [...prev, { route: currentRoute, params: routeParams }]);
            } else if (!isGoingToSecondary) {
                // Əsas səhifəyə gedəndə tarixi sıfırla
                setHistoryStack([]);
            }
        }

        setCurrentRoute(route);
        setRouteParams(params);
        sessionStorage.setItem('currentRoute', route);
        sessionStorage.setItem('routeParams', JSON.stringify(params));
    };

    const handleBack = () => {
        if (historyStack.length === 0) return;
        const newStack = [...historyStack];
        const prev = newStack.pop();
        setHistoryStack(newStack);
        setCurrentRoute(prev.route);
        setRouteParams(prev.params);
        sessionStorage.setItem('currentRoute', prev.route);
        sessionStorage.setItem('routeParams', JSON.stringify(prev.params));
    };

    // Geri düyməsi yalnız ikinci dərəcəli səhifələrdə və tarixçə varsa görünsün
    // Profile xüsusi hal: öz profilindəsə göstərmə, başqasının profilindəsə göstər
    const isOwnProfile = currentRoute === 'profile' && (!routeParams?.userId || routeParams?.userId === currentUser?.id);
    const canGoBack = SECONDARY_ROUTES.includes(currentRoute) && historyStack.length > 0 && !isOwnProfile;

    if (loading) return <LoadingSpinner />;

    // Route logic
    const renderPage = () => {
        // İstifadəçi yoxdursa və açıq səhifələrdə deyilsə, Landing-ə göndər
        if (!currentUser && currentRoute !== 'login' && currentRoute !== 'register' && currentRoute !== 'forgot-password') {
            return <Landing onNavigate={handleNavigate} />;
        }

        // Email təsdiqlənməyibsə və Dashboard və ya digər bağlı səhifələrə girmək istəyirsə
        const isAuthRoute = ['login', 'register', 'forgot-password', 'landing'].includes(currentRoute);

        if (currentUser && !currentUser.email_confirmed_at && !isAuthRoute) {
            return (
                <Register
                    onNavigate={handleNavigate}
                    onRegisterDone={() => setShowOnboarding(true)}
                />
            );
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
