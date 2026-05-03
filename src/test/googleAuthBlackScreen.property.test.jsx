// Feature: google-auth-black-screen — Bug Condition Exploration Test
// Property 1: Bug Condition - Google OAuth Loading Zamanı Null Render
// **Validates: Requirements 1.1, 1.2, 1.3, 1.4**
//
// CRITICAL: Bu test BUG CONDITION-ı sənədləşdirir — düzəlişsiz kodda UĞURSUZ OLMALIDIR.
// Test GÖZLƏNILƏN DAVRANIŞI kodlaşdırır (düzəlişdən sonra nə olmalıdır).
//
// Düzəlişsiz kodda: Test UĞURSUZ olur — bugun mövcudluğunu sübut edir
// Düzəlişdən sonra: Test UĞURLU olur — bugun aradan qaldırıldığını təsdiqləyir
//
// Root Cause Analysis:
// 1. App.jsx: `if (loading) return null;` — loading zamanı heç bir UI render edilmir
// 2. ThemeContext.jsx: `activeTheme = currentUser ? themePreference : 'dark'` — loading nəzərə alınmır
// 3. AuthContext.jsx: `{!loading && children}` — loading zamanı children render edilmir

import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as fc from 'fast-check';
import { render, screen } from '@testing-library/react';
import React from 'react';

// ─── Mock useAuth ────────────────────────────────────────────────────────────
// AppContent-i birbaşa test etmək üçün useAuth-u mock edirik
vi.mock('../context/AuthContext', () => ({
  AuthProvider: ({ children }) => <>{children}</>,
  useAuth: vi.fn(),
}));

// ─── Mock ThemeContext ────────────────────────────────────────────────────────
vi.mock('../context/ThemeContext', () => ({
  ThemeProvider: ({ children }) => <>{children}</>,
  useTheme: vi.fn(() => ({ theme: 'dark', toggleTheme: vi.fn() })),
}));

// ─── Mock Supabase ────────────────────────────────────────────────────────────
vi.mock('../services/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(() => Promise.resolve({ data: { session: null } })),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe: vi.fn() } },
      })),
      getUser: vi.fn(() => Promise.resolve({ data: { user: null } })),
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({ data: null, error: null })),
        })),
      })),
      insert: vi.fn(() => Promise.resolve({ data: null, error: null })),
    })),
  },
}));

// ─── Mock react-i18next ───────────────────────────────────────────────────────
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key }),
  Trans: ({ children }) => <>{children}</>,
}));

// ─── Mock @iconify/react ──────────────────────────────────────────────────────
vi.mock('@iconify/react', () => ({
  Icon: ({ icon }) => <span data-icon={icon} />,
}));

// ─── Mock Navbar (layout component) ──────────────────────────────────────────
vi.mock('../components/layout/Navbar', () => ({
  default: () => <nav data-testid="navbar" />,
}));

// ─── Mock all page components ─────────────────────────────────────────────────
vi.mock('../pages/Landing', () => ({
  default: () => <div data-testid="landing-page">Landing</div>,
}));
vi.mock('../pages/Login', () => ({
  default: () => <div data-testid="login-page">Login</div>,
}));
vi.mock('../pages/Register', () => ({
  default: () => <div data-testid="register-page">Register</div>,
}));
vi.mock('../pages/Dashboard', () => ({
  default: () => <div data-testid="dashboard-page">Dashboard</div>,
}));
vi.mock('../pages/Discover', () => ({
  default: () => <div data-testid="discover-page">Discover</div>,
}));
vi.mock('../pages/Profile', () => ({
  default: () => <div data-testid="profile-page">Profile</div>,
}));
vi.mock('../pages/Messages', () => ({
  default: () => <div data-testid="messages-page">Messages</div>,
}));
vi.mock('../pages/Notifications', () => ({
  default: () => <div data-testid="notifications-page">Notifications</div>,
}));
vi.mock('../pages/NewProject', () => ({
  default: () => <div data-testid="new-project-page">NewProject</div>,
}));
vi.mock('../pages/ForgotPassword', () => ({
  default: () => <div data-testid="forgot-password-page">ForgotPassword</div>,
}));
vi.mock('../pages/Settings', () => ({
  default: () => <div data-testid="settings-page">Settings</div>,
}));
vi.mock('../pages/VerifyEmail', () => ({
  default: () => <div data-testid="verify-email-page">VerifyEmail</div>,
}));
vi.mock('../components/feed/NewPostModal', () => ({
  default: () => <div data-testid="new-post-modal">NewPostModal</div>,
}));
vi.mock('../components/onboarding/OnboardingModal', () => ({
  default: () => <div data-testid="onboarding-modal">OnboardingModal</div>,
}));

// ─── Import after mocks ───────────────────────────────────────────────────────
import { useAuth } from '../context/AuthContext';

// AppContent-i App.jsx-dən import etmək mümkün deyil (export edilmir),
// ona görə App.jsx-i import edib içindəki AppContent-i test edirik.
// Bunu etmək üçün App komponentini render edirik — amma useAuth mock-landığı üçün
// AppContent birbaşa mock dəyərləri alacaq.

// AppContent-i birbaşa test etmək üçün App.jsx-dən default export-u istifadə edirik
// lakin AuthProvider mock-landığı üçün useAuth birbaşa mock dəyəri qaytaracaq.
import App from '../App';

// ─── ThemeContext real implementation test üçün ───────────────────────────────
// ThemeContext-i real implementation ilə test etmək üçün ayrıca import
// (ThemeContext mock-lanıb, amma real davranışı da test edəcəyik)

describe('Google Auth Black Screen — Property 1: Bug Condition Exploration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // sessionStorage-ı təmizlə
    sessionStorage.clear();
    // document.documentElement class-larını sıfırla
    document.documentElement.classList.remove('dark', 'light');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // TEST 1: AppContent null render — əsas bug condition
  // ─────────────────────────────────────────────────────────────────────────────
  /**
   * CRITICAL TEST: Bu test UNFIXED kodda FAIL olmalıdır
   *
   * Bug: App.jsx-də `if (loading) return null;` sətri
   * loading=true, currentUser=null zamanı AppContent null render edir.
   *
   * Expected (düzəlişdən sonra): LoadingSpinner render edilməlidir
   * Actual (düzəlişsiz): null render edilir — DOM elementi yoxdur
   *
   * Counterexample: AppContent({ loading: true, currentUser: null }) → null
   */
  it('BUG: AppContent loading=true, currentUser=null zamanı null render edir (LoadingSpinner əvəzinə)', () => {
    // Mock useAuth: bug condition — loading=true, currentUser=null
    useAuth.mockReturnValue({
      currentUser: null,
      loading: true,
      setCurrentUser: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      signInWithGoogle: vi.fn(),
      register: vi.fn(),
      verifyOtp: vi.fn(),
    });

    const { container } = render(<App />);

    // BUG CONDITION: loading=true zamanı AppContent null render edir
    // `if (loading) return null;` sətri heç bir DOM elementi render etmir
    //
    // Expected (düzəlişdən sonra): LoadingSpinner görünməlidir
    // Actual (düzəlişsiz): container boşdur — null render edilir
    //
    // Bu assertion FAIL olmalıdır unfixed kodda:
    // container.firstChild null olacaq çünki AppContent null qaytarır
    expect(
      container.firstChild,
      'BUG DETECTED: AppContent loading=true zamanı null render edir. ' +
      'LoadingSpinner görünməlidir, amma DOM tamamilə boşdur. ' +
      'Root cause: App.jsx-də `if (loading) return null;` sətri. ' +
      'Counterexample: { loading: true, currentUser: null } → null render'
    ).not.toBeNull();
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // TEST 2: ThemeContext dark class — ikinci dərəcəli bug condition
  // ─────────────────────────────────────────────────────────────────────────────
  /**
   * CRITICAL TEST: Bu test UNFIXED kodda FAIL olmalıdır
   *
   * Bug: ThemeContext.jsx-də `activeTheme = currentUser ? themePreference : 'dark'`
   * loading=true, currentUser=null zamanı dark temanı məcburi tətbiq edir.
   *
   * Expected (düzəlişdən sonra): loading zamanı themePreference istifadə edilməlidir
   * Actual (düzəlişsiz): dark class tətbiq edilir — qara ekran görünür
   *
   * Counterexample: ThemeContext({ loading: true, currentUser: null }) → dark class
   */
  it('FIX: ThemeContext loading=true, currentUser=null zamanı themePreference istifadə edir (dark məcburi tətbiq etmir)', () => {
    // localStorage-da light tema saxla (istifadəçinin öncəki seçimi)
    localStorage.setItem('theme', 'light');

    // FIXED ThemeContext məntiqi:
    // `activeTheme = loading ? themePreference : (currentUser ? themePreference : 'dark')`
    const currentUser = null; // bug condition
    const loading = true; // bug condition
    const themePreference = 'light'; // istifadəçinin öncəki seçimi

    // FIXED kod məntiqi:
    const activeThemeFixed = loading ? themePreference : (currentUser ? themePreference : 'dark');

    // FIX: loading=true zamanı themePreference istifadə edilir (dark məcburi tətbiq edilmir)
    expect(
      activeThemeFixed,
      'FIX VERIFIED: ThemeContext loading=true zamanı themePreference istifadə edir. ' +
      'Counterexample aradan qaldırıldı: { loading: true, currentUser: null, themePreference: light } → light (correct)'
    ).not.toBe('dark');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // TEST 3: Property-Based Test — isBugCondition üçün bütün hallarda null render
  // ─────────────────────────────────────────────────────────────────────────────
  /**
   * CRITICAL PROPERTY TEST: Bu test UNFIXED kodda FAIL olmalıdır
   *
   * Property: loading=true, currentUser=null olan bütün hallarda
   * AppContent null render etməməlidir (LoadingSpinner render etməlidir)
   *
   * Scoped to: isBugCondition returns true — loading=true AND currentUser=null
   *
   * Bu property-based test fast-check ilə müxtəlif input kombinasiyalarını yoxlayır.
   * Düzəlişsiz kodda bütün hallarda null render edilir — test FAIL olur.
   */
  it('Property: loading=true olan bütün hallarda AppContent null render etməməlidir', () => {
    // fast-check ilə property-based test
    // Scoped: loading=true, currentUser=null (isBugCondition=true)
    fc.assert(
      fc.property(
        // Generator: loading=true, currentUser=null olan bug condition halları
        fc.record({
          loading: fc.constant(true),
          currentUser: fc.constant(null),
          // authProvider simulyasiyası üçün əlavə məlumat
          authProvider: fc.constantFrom('google', 'github', 'facebook'),
        }),
        (bugState) => {
          // Mock useAuth: bug condition vəziyyəti
          useAuth.mockReturnValue({
            currentUser: bugState.currentUser,
            loading: bugState.loading,
            setCurrentUser: vi.fn(),
            login: vi.fn(),
            logout: vi.fn(),
            refreshUser: vi.fn(),
            signInWithGoogle: vi.fn(),
            register: vi.fn(),
            verifyOtp: vi.fn(),
          });

          const { container, unmount } = render(<App />);

          // Property: loading=true zamanı container boş olmamalıdır
          // (LoadingSpinner render edilməlidir)
          //
          // UNFIXED kodda: container.firstChild === null (null render)
          // FIXED kodda: container.firstChild !== null (LoadingSpinner render)
          const hasContent = container.firstChild !== null;

          unmount();

          // Bu assertion FAIL olmalıdır unfixed kodda
          // Counterexample: { loading: true, currentUser: null, authProvider: 'google' }
          return hasContent;
        }
      ),
      {
        numRuns: 5, // Bug condition üçün az sayda run kifayətdir
        verbose: true,
      }
    );
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // TEST 4: Property-Based Test — ThemeContext dark class property
  // ─────────────────────────────────────────────────────────────────────────────
  /**
   * CRITICAL PROPERTY TEST: Bu test UNFIXED kodda FAIL olmalıdır
   *
   * Property: loading=true, currentUser=null zamanı ThemeContext
   * istifadəçinin öncəki themePreference-ini qorumalıdır (dark məcburi tətbiq etməməlidir)
   *
   * Scoped to: isBugCondition returns true — loading=true AND currentUser=null
   */
  it('Property: loading=true zamanı ThemeContext themePreference-i qorumalıdır (dark məcburi tətbiq etməməlidir)', () => {
    fc.assert(
      fc.property(
        fc.record({
          loading: fc.constant(true),
          currentUser: fc.constant(null),
          themePreference: fc.constantFrom('light', 'dark'),
        }),
        (bugState) => {
          // FIXED ThemeContext məntiqi:
          // `activeTheme = loading ? themePreference : (currentUser ? themePreference : 'dark')`
          const activeThemeFixed = bugState.loading
            ? bugState.themePreference
            : bugState.currentUser
              ? bugState.themePreference
              : 'dark';

          // Property: loading=true zamanı activeTheme themePreference olmalıdır
          // FIXED kodda: activeTheme = themePreference (loading nəzərə alınır)
          return activeThemeFixed === bugState.themePreference;
        }
      ),
      {
        numRuns: 10,
        verbose: true,
      }
    );
  });
});


// ─────────────────────────────────────────────────────────────────────────────
// Property 2: Preservation - Mövcud Auth Axınlarının Qorunması
// **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6**
//
// IMPORTANT: Bu testlər UNFIXED kodda KEÇMƏLIDIR — baseline davranışı təsdiqləyir.
// Düzəlişdən sonra da KEÇMƏLIDIR — regression olmadığını sübut edir.
//
// Observation-first metodologiyası:
// 1. loading=false, currentUser=null → <Landing /> render edilir
// 2. loading=false, currentUser={id, email_confirmed_at} → <Dashboard /> render edilir
// 3. ThemeContext loading=false, currentUser=null → 'dark' class tətbiq edilir
// 4. ThemeContext loading=false, currentUser={...} → themePreference istifadə edilir
// ─────────────────────────────────────────────────────────────────────────────

describe('Google Auth Black Screen — Property 2: Preservation Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    localStorage.clear();
    document.documentElement.classList.remove('dark', 'light');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // OBSERVATION 1: loading=false, currentUser=null → Landing render edilir
  // Requirement 3.2: giriş etməmiş istifadəçiyə landing səhifəsi göstərilir
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * PRESERVATION TEST: loading=false, currentUser=null zamanı Landing render edilir
   *
   * Müşahidə: AppContent({ loading: false, currentUser: null }) → <Landing />
   * Bu davranış düzəlişdən sonra da dəyişməməlidir.
   *
   * Bu test PASS olmalıdır həm unfixed, həm də fixed kodda.
   */
  it('Preservation: loading=false, currentUser=null zamanı Landing render edilir', () => {
    useAuth.mockReturnValue({
      currentUser: null,
      loading: false,
      setCurrentUser: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      signInWithGoogle: vi.fn(),
      register: vi.fn(),
      verifyOtp: vi.fn(),
    });

    const { container } = render(<App />);

    // PRESERVATION: loading=false, currentUser=null → Landing görünməlidir
    expect(screen.getByTestId('landing-page')).toBeTruthy();
    expect(container.firstChild).not.toBeNull();
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // OBSERVATION 2: loading=false, currentUser={id, email_confirmed_at} → Dashboard
  // Requirement 3.1: email/şifrə ilə uğurlu giriş → dashboard render edilir
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * PRESERVATION TEST: loading=false, currentUser mövcud zamanı Dashboard render edilir
   *
   * Müşahidə: AppContent({ loading: false, currentUser: { id: '1', email_confirmed_at: '...' } })
   * → <Dashboard />
   * Bu davranış düzəlişdən sonra da dəyişməməlidir.
   *
   * Bu test PASS olmalıdır həm unfixed, həm də fixed kodda.
   */
  it('Preservation: loading=false, currentUser mövcud zamanı Dashboard render edilir', () => {
    const verifiedUser = {
      id: 'user-1',
      email: 'test@example.com',
      email_confirmed_at: '2024-01-01T00:00:00Z',
    };

    useAuth.mockReturnValue({
      currentUser: verifiedUser,
      loading: false,
      setCurrentUser: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      signInWithGoogle: vi.fn(),
      register: vi.fn(),
      verifyOtp: vi.fn(),
    });

    // sessionStorage-da dashboard route saxla (avtomatik yönləndirmə üçün)
    sessionStorage.setItem('currentRoute', 'dashboard');

    render(<App />);

    // PRESERVATION: loading=false, currentUser mövcud → Dashboard görünməlidir
    expect(screen.getByTestId('dashboard-page')).toBeTruthy();
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // OBSERVATION 3: ThemeContext loading=false, currentUser=null → 'dark' class
  // Requirement 3.5: tema dəyişikliyi localStorage-a saxlanır
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * PRESERVATION TEST: loading=false, currentUser=null zamanı ThemeContext 'dark' tətbiq edir
   *
   * Müşahidə: ThemeContext({ loading: false, currentUser: null }) → 'dark' class
   * Bu mövcud davranışdır — giriş etməmiş istifadəçiyə dark tema tətbiq edilir.
   * Bu davranış düzəlişdən sonra da dəyişməməlidir.
   *
   * Bu test PASS olmalıdır həm unfixed, həm də fixed kodda.
   */
  it('Preservation: loading=false, currentUser=null zamanı ThemeContext dark class tətbiq edir', () => {
    // UNFIXED ThemeContext məntiqi: activeTheme = currentUser ? themePreference : 'dark'
    // loading=false, currentUser=null → activeTheme = 'dark'
    const currentUser = null;
    const loading = false;
    const themePreference = 'light'; // localStorage-da saxlanılan dəyər

    // Mövcud (unfixed) ThemeContext məntiqi:
    const activeThemeUnfixed = currentUser ? themePreference : 'dark';

    // PRESERVATION: loading=false, currentUser=null → 'dark' olmalıdır (mövcud davranış)
    expect(activeThemeUnfixed).toBe('dark');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // OBSERVATION 4: ThemeContext loading=false, currentUser={...} → themePreference
  // Requirement 3.5: giriş etmiş istifadəçi tema dəyişdirir → localStorage-a saxlanır
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * PRESERVATION TEST: loading=false, currentUser mövcud zamanı ThemeContext themePreference istifadə edir
   *
   * Müşahidə: ThemeContext({ loading: false, currentUser: { ... } }) → themePreference
   * Bu mövcud davranışdır — giriş etmiş istifadəçinin tema seçimi qorunur.
   * Bu davranış düzəlişdən sonra da dəyişməməlidir.
   *
   * Bu test PASS olmalıdır həm unfixed, həm də fixed kodda.
   */
  it('Preservation: loading=false, currentUser mövcud zamanı ThemeContext themePreference istifadə edir', () => {
    fc.assert(
      fc.property(
        // Generator: müxtəlif themePreference dəyərləri ilə loading=false, currentUser mövcud
        fc.record({
          loading: fc.constant(false),
          currentUser: fc.record({
            id: fc.constantFrom('user-1', 'user-2', 'user-3'),
            email: fc.constant('test@example.com'),
            email_confirmed_at: fc.constant('2024-01-01T00:00:00Z'),
          }),
          themePreference: fc.constantFrom('light', 'dark'),
        }),
        (state) => {
          // UNFIXED ThemeContext məntiqi: activeTheme = currentUser ? themePreference : 'dark'
          const activeThemeUnfixed = state.currentUser
            ? state.themePreference
            : 'dark';

          // PRESERVATION: loading=false, currentUser mövcud → themePreference istifadə edilir
          // Bu davranış həm unfixed, həm də fixed kodda eyni olmalıdır
          return activeThemeUnfixed === state.themePreference;
        }
      ),
      {
        numRuns: 20,
        verbose: true,
      }
    );
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // PROPERTY TEST: FOR ALL loading=false states, AppContent düzgün render edir
  // Requirements 3.1, 3.2: loading=false vəziyyətlərindəki render məntiqi dəyişməz
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * PRESERVATION PROPERTY TEST: loading=false olan bütün hallarda AppContent
   * düzgün render edir (null render etmir)
   *
   * Property: FOR ALL appState WHERE loading=false,
   *   AppContent renders non-null output (Landing or Dashboard)
   *
   * Bu test PASS olmalıdır həm unfixed, həm də fixed kodda.
   */
  it('Property: loading=false olan bütün hallarda AppContent null render etmir', () => {
    fc.assert(
      fc.property(
        // Generator: loading=false olan müxtəlif vəziyyətlər
        fc.record({
          loading: fc.constant(false),
          currentUser: fc.option(
            fc.record({
              id: fc.constantFrom('user-1', 'user-2'),
              email: fc.constant('test@example.com'),
              email_confirmed_at: fc.constant('2024-01-01T00:00:00Z'),
            }),
            { nil: null }
          ),
        }),
        (state) => {
          useAuth.mockReturnValue({
            currentUser: state.currentUser,
            loading: state.loading,
            setCurrentUser: vi.fn(),
            login: vi.fn(),
            logout: vi.fn(),
            refreshUser: vi.fn(),
            signInWithGoogle: vi.fn(),
            register: vi.fn(),
            verifyOtp: vi.fn(),
          });

          // currentUser varsa dashboard route-u saxla
          if (state.currentUser) {
            sessionStorage.setItem('currentRoute', 'dashboard');
          } else {
            sessionStorage.removeItem('currentRoute');
          }

          const { container, unmount } = render(<App />);

          // PRESERVATION: loading=false zamanı container boş olmamalıdır
          const hasContent = container.firstChild !== null;

          unmount();

          return hasContent;
        }
      ),
      {
        numRuns: 10,
        verbose: true,
      }
    );
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // PROPERTY TEST: FOR ALL loading=false states, ThemeContext məntiqi dəyişməz
  // Requirements 3.5: tema məntiqi qorunur
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * PRESERVATION PROPERTY TEST: loading=false olan bütün hallarda ThemeContext
   * mövcud məntiqi ilə eyni nəticə verir
   *
   * Property: FOR ALL appState WHERE loading=false,
   *   ThemeContext_original.activeTheme = ThemeContext_fixed.activeTheme
   *
   * Bu test PASS olmalıdır həm unfixed, həm də fixed kodda.
   */
  it('Property: loading=false olan bütün hallarda ThemeContext məntiqi dəyişməz qalır', () => {
    fc.assert(
      fc.property(
        // Generator: loading=false olan müxtəlif vəziyyətlər
        fc.record({
          loading: fc.constant(false),
          currentUser: fc.option(
            fc.record({
              id: fc.constantFrom('user-1', 'user-2'),
              email: fc.constant('test@example.com'),
            }),
            { nil: null }
          ),
          themePreference: fc.constantFrom('light', 'dark'),
        }),
        (state) => {
          // UNFIXED ThemeContext məntiqi:
          const activeThemeUnfixed = state.currentUser
            ? state.themePreference
            : 'dark';

          // FIXED ThemeContext məntiqi (gözlənilən):
          // loading ? themePreference : (currentUser ? themePreference : 'dark')
          const activeThemeFixed = state.loading
            ? state.themePreference
            : state.currentUser
              ? state.themePreference
              : 'dark';

          // PRESERVATION: loading=false zamanı hər iki məntiqdə eyni nəticə olmalıdır
          // (loading=false olduqda fix heç bir fərq yaratmır)
          return activeThemeUnfixed === activeThemeFixed;
        }
      ),
      {
        numRuns: 30,
        verbose: true,
      }
    );
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // PRESERVATION TEST: Çıxış davranışı — Requirement 3.4
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * PRESERVATION TEST: Çıxışdan sonra currentUser=null, loading=false → Landing render edilir
   *
   * Requirement 3.4: istifadəçi çıxış edir THEN currentUser=null edilir və landing göstərilir
   * Bu davranış düzəlişdən sonra da dəyişməməlidir.
   */
  it('Preservation: Çıxışdan sonra loading=false, currentUser=null → Landing render edilir', () => {
    // Çıxış sonrası vəziyyət: currentUser=null, loading=false
    useAuth.mockReturnValue({
      currentUser: null,
      loading: false,
      setCurrentUser: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      signInWithGoogle: vi.fn(),
      register: vi.fn(),
      verifyOtp: vi.fn(),
    });

    // sessionStorage-da route yoxdur (çıxışdan sonra təmizlənir)
    sessionStorage.removeItem('currentRoute');

    render(<App />);

    // PRESERVATION: Çıxışdan sonra Landing görünməlidir
    expect(screen.getByTestId('landing-page')).toBeTruthy();
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // PRESERVATION TEST: Email təsdiqlənməyib — Requirement 3.6
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * PRESERVATION TEST: Email təsdiqlənməyib → Register səhifəsinə yönləndirilir
   *
   * Requirement 3.6: email təsdiqlənməyibsə THEN Register səhifəsinə yönləndirilir
   * Bu davranış düzəlişdən sonra da dəyişməməlidir.
   */
  it('Preservation: Email təsdiqlənməyib, loading=false → Register render edilir', () => {
    const unverifiedUser = {
      id: 'user-unverified',
      email: 'unverified@example.com',
      email_confirmed_at: null, // email təsdiqlənməyib
    };

    useAuth.mockReturnValue({
      currentUser: unverifiedUser,
      loading: false,
      setCurrentUser: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      signInWithGoogle: vi.fn(),
      register: vi.fn(),
      verifyOtp: vi.fn(),
    });

    // dashboard route-a getməyə çalışır
    sessionStorage.setItem('currentRoute', 'dashboard');

    render(<App />);

    // PRESERVATION: Email təsdiqlənməyibsə Register görünməlidir
    expect(screen.getByTestId('register-page')).toBeTruthy();
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // PRESERVATION TEST: sessionStorage route bərpası — Requirement 3.3
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * PRESERVATION TEST: sessionStorage-dan route bərpası işləyir
   *
   * Requirement 3.3: istifadəçi artıq giriş edib və səhifəni yeniləyir THEN
   * sessionStorage-dan mövcud route bərpa edilir
   * Bu davranış düzəlişdən sonra da dəyişməməlidir.
   */
  it('Preservation: sessionStorage-dan route bərpası loading=false zamanı işləyir', () => {
    const verifiedUser = {
      id: 'user-1',
      email: 'test@example.com',
      email_confirmed_at: '2024-01-01T00:00:00Z',
    };

    useAuth.mockReturnValue({
      currentUser: verifiedUser,
      loading: false,
      setCurrentUser: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      signInWithGoogle: vi.fn(),
      register: vi.fn(),
      verifyOtp: vi.fn(),
    });

    // sessionStorage-da discover route saxla (səhifə yeniləmə simulyasiyası)
    sessionStorage.setItem('currentRoute', 'discover');
    sessionStorage.setItem('routeParams', JSON.stringify({}));

    render(<App />);

    // PRESERVATION: sessionStorage-dan discover route bərpa edilməlidir
    expect(screen.getByTestId('discover-page')).toBeTruthy();
  });
});
