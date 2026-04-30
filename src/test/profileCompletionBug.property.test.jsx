// Feature: profile-completion-indicator-fix — Bug Condition Exploration Test
// Property 1: Bug Condition - Real-time Profil Göstəricisi Yenilənməsi
// **Validates: Requirements 1.1, 1.2, 1.3**
//
// CRITICAL: This test documents the BUG CONDITION that exists in unfixed code.
// The test encodes the EXPECTED BEHAVIOR (what should happen after the fix).
// 
// On UNFIXED code: Test MAY PASS if the bug is not reproducible in test environment
// On FIXED code: Test MUST PASS
//
// Root Cause Analysis:
// 1. Dashboard useEffect dependency [feedType, currentUser?.id] doesn't watch full currentUser object
// 2. refreshUser() only fetches auth metadata, not profiles table data
// 3. Profile updates don't trigger Dashboard re-render

import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as fc from 'fast-check';
import { render, screen, waitFor } from '@testing-library/react';
import Dashboard from '../pages/Dashboard';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabaseClient';

// Mock Supabase
vi.mock('../services/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe: vi.fn() } }
      })),
      getUser: vi.fn(),
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(),
        })),
      })),
      insert: vi.fn(),
      update: vi.fn(() => ({
        eq: vi.fn(),
      })),
    })),
  },
}));

// Mock postsService
vi.mock('../services/postsService', () => ({
  postsService: {
    getAll: vi.fn(() => Promise.resolve([])),
  },
}));

// Mock i18next
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key) => key,
  }),
}));

// Mock iconify
vi.mock('@iconify/react', () => ({
  Icon: ({ icon }) => <span data-icon={icon} />,
}));

// Add React import for test component
import React from 'react';

/**
 * Helper: profileCompletion hesablama funksiyası (Dashboard.jsx-dən kopyalanıb)
 */
function profileCompletion(u) {
  if (!u) return 0;
  let score = 0, total = 5;
  if (u.avatar) score++;
  if (u.bio && u.bio.length > 0) score++;
  if (u.field) score++;
  if (u.university) score++;
  if (u.skills && u.skills.length >= 1) score++;
  return Math.round((score / total) * 100);
}

/**
 * Helper: Test user yaratmaq üçün generator
 */
const userWithFieldsArbitrary = (completedFields) => {
  return fc.record({
    id: fc.constant('test-user-id'),
    email: fc.constant('test@example.com'),
    name: fc.constant('Test User'),
    avatar: completedFields >= 1 ? fc.constant('https://example.com/avatar.jpg') : fc.constant(null),
    bio: completedFields >= 2 ? fc.constant('Test bio') : fc.constant(''),
    field: completedFields >= 3 ? fc.constant('Proqramlaşdırma') : fc.constant(''),
    university: completedFields >= 4 ? fc.constant('Test University') : fc.constant(''),
    skills: completedFields >= 5 ? fc.constant([{ n: 'JavaScript', l: 'Orta' }]) : fc.constant([]),
    following: fc.constant([]),
    followers: fc.constant([]),
  });
};

describe('Profile Completion Bug — Property 1: Bug Condition Exploration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Mock getSession to return null initially
    supabase.auth.getSession.mockResolvedValue({
      data: { session: null },
    });
    
    // Mock getUser to return null initially
    supabase.auth.getUser.mockResolvedValue({
      data: { user: null },
    });
  });

  /**
   * CRITICAL TEST: refreshUser() yalnız auth metadata-nı yeniləyir
   * 
   * Root Cause: refreshUser() funksiyası yalnız supabase.auth.getUser() çağırır
   * və auth metadata-nı yeniləyir. Amma profil məlumatları (avatar, bio, skills və s.)
   * profiles cədvəlində saxlanılır və bu məlumatlar yenilənmir.
   * 
   * Expected: refreshUser() həm auth metadata, həm də profiles cədvəlindən 
   * məlumatları oxumalı və birləşdirməlidir
   */
  it('BUG: refreshUser() yalnız auth metadata-nı yeniləyir, profiles cədvəlindən oxumur', async () => {
    // Auth metadata-da yalnız əsas məlumatlar var
    const authUser = {
      id: 'test-user-id',
      email: 'test@example.com',
      user_metadata: {
        name: 'Test User',
        field: '',
        university: '',
      },
    };

    // Profiles cədvəlində tam profil məlumatları var
    const profileData = {
      id: 'test-user-id',
      avatar: 'https://example.com/avatar.jpg',
      bio: 'Test bio content',
      field: 'Proqramlaşdırma',
      university: 'Test University',
      skills: [{ n: 'JavaScript', l: 'Orta' }],
    };

    // Mock auth.getUser() - yalnız auth metadata qaytarır
    supabase.auth.getUser.mockResolvedValue({
      data: { user: authUser },
    });

    // Mock profiles cədvəli sorğusu - tam profil məlumatları qaytarır
    const mockSelect = vi.fn(() => ({
      eq: vi.fn(() => ({
        single: vi.fn(() => Promise.resolve({ data: profileData, error: null })),
      })),
    }));
    supabase.from.mockReturnValue({ select: mockSelect });

    // Test: refreshUser() çağırıldıqda profiles cədvəlindən oxumalıdır
    // BUG: Unfixed kodda refreshUser() profiles cədvəlindən oxumur
    
    // Create a test component that calls refreshUser
    const TestComponent = () => {
      const { refreshUser, currentUser } = useAuth();
      
      React.useEffect(() => {
        refreshUser();
      }, []);

      return (
        <div>
          <div data-testid="avatar">{currentUser?.avatar || 'no-avatar'}</div>
          <div data-testid="bio">{currentUser?.bio || 'no-bio'}</div>
          <div data-testid="skills">{currentUser?.skills?.length || 0}</div>
        </div>
      );
    };

    // Mock initial session
    supabase.auth.getSession.mockResolvedValue({
      data: {
        session: {
          user: authUser,
        },
      },
    });

    supabase.auth.onAuthStateChange.mockImplementation((callback) => {
      callback('SIGNED_IN', { user: authUser });
      return {
        data: { subscription: { unsubscribe: vi.fn() } },
      };
    });

    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    );

    await waitFor(() => {
      // BUG: Unfixed kodda refreshUser() profiles cədvəlindən oxumur
      // Expected: avatar, bio, skills profiles cədvəlindən gəlməlidir
      // Actual (unfixed): yalnız auth metadata-dan gələn məlumatlar var
      
      const avatar = screen.getByTestId('avatar').textContent;
      const bio = screen.getByTestId('bio').textContent;
      const skills = screen.getByTestId('skills').textContent;

      // Bu assertionlar FAIL olmalıdır unfixed kodda
      expect(
        avatar,
        'BUG DETECTED: refreshUser() profiles cədvəlindən avatar oxumur'
      ).toBe(profileData.avatar);

      expect(
        bio,
        'BUG DETECTED: refreshUser() profiles cədvəlindən bio oxumur'
      ).toBe(profileData.bio);

      expect(
        skills,
        'BUG DETECTED: refreshUser() profiles cədvəlindən skills oxumur'
      ).toBe(String(profileData.skills.length));
    });
  });

  /**
   * CRITICAL TEST: Bu test UNFIXED kodda FAIL olmalıdır
   * 
   * Scenario 1: İstifadəçi Profile səhifəsində məlumat dəyişir (avatar, bio əlavə edir) 
   * və Dashboard-a qayıdır - göstərici yenilənmir
   * 
   * Root Cause: Dashboard useEffect dependency array yalnız currentUser?.id izləyir,
   * currentUser obyektinin özündəki dəyişiklikləri (avatar, bio, skills) izləmir.
   * 
   * Expected: Dashboard komponenti profil dəyişikliklərindən sonra dərhal yenilənməli 
   * və düzgün tamamlanma faizini göstərməlidir
   */
  it('BUG: Dashboard göstəricisi profil məlumatı dəyişdikdə real-time yenilənmir', async () => {
    // İlkin user: 0 element tamamlanıb (0%)
    const initialUser = {
      id: 'test-user-id',
      email: 'test@example.com',
      name: 'Test User',
      avatar: null,
      bio: '',
      field: '',
      university: '',
      skills: [],
      following: [],
      followers: [],
    };

    // Mock initial session
    supabase.auth.getSession.mockResolvedValue({
      data: {
        session: {
          user: {
            id: initialUser.id,
            email: initialUser.email,
            user_metadata: initialUser,
          },
        },
      },
    });

    // Mock getUser to return initial user
    supabase.auth.getUser.mockResolvedValue({
      data: {
        user: {
          id: initialUser.id,
          email: initialUser.email,
          user_metadata: initialUser,
        },
      },
    });

    // Mock onAuthStateChange
    let authCallback;
    supabase.auth.onAuthStateChange.mockImplementation((callback) => {
      authCallback = callback;
      callback('SIGNED_IN', {
        user: {
          id: initialUser.id,
          email: initialUser.email,
          user_metadata: initialUser,
        },
      });
      return {
        data: { subscription: { unsubscribe: vi.fn() } },
      };
    });

    const { rerender, container } = render(
      <AuthProvider>
        <Dashboard onNavigate={vi.fn()} />
      </AuthProvider>
    );

    // İlkin vəziyyət: 0% göstərilməlidir
    await waitFor(() => {
      expect(container.textContent).toContain('0%');
    });

    // Profil məlumatı dəyişir: avatar və bio əlavə olunur (2 element → 40%)
    // Bu, Profile.jsx-də saveEdit() çağırıldıqda baş verir
    const updatedUser = {
      ...initialUser,
      avatar: 'https://example.com/avatar.jpg',
      bio: 'Test bio content',
    };

    // Mock getUser to return updated user (simulating refreshUser() call)
    supabase.auth.getUser.mockResolvedValue({
      data: {
        user: {
          id: updatedUser.id,
          email: updatedUser.email,
          user_metadata: updatedUser,
        },
      },
    });

    // Simulate auth state change (Profile.jsx updates currentUser via setCurrentUser)
    // Note: ID hasn't changed, only profile fields changed
    authCallback('USER_UPDATED', {
      user: {
        id: updatedUser.id, // SAME ID
        email: updatedUser.email,
        user_metadata: updatedUser,
      },
    });

    // Wait a bit for any potential re-renders
    await new Promise(resolve => setTimeout(resolve, 100));

    // BUG: Dashboard göstəricisi yenilənməməlidir (unfixed kodda)
    // Expected behavior: 40% göstərilməlidir (2/5 = 40%)
    // Actual behavior (unfixed): 0% göstərilməyə davam edir
    // 
    // Root cause: useEffect dependency [feedType, currentUser?.id] doesn't trigger
    // when currentUser object properties change (avatar, bio) because ID is the same
    
    // Bu assertion FAIL olmalıdır unfixed kodda
    const has40Percent = container.textContent.includes('40%');
    expect(
      has40Percent,
      'BUG DETECTED: Dashboard göstəricisi profil dəyişikliklərindən sonra yenilənmir. ' +
      '40% göstərilməlidir amma göstərilmir. ' +
      'Root cause: useEffect dependency array yalnız currentUser?.id izləyir, ' +
      'currentUser obyektinin özündəki dəyişiklikləri izləmir.'
    ).toBe(true);
  });

  /**
   * CRITICAL TEST: Bu test UNFIXED kodda FAIL olmalıdır
   * 
   * Scenario 2: İstifadəçi 2 elementi tamamlayıb və səhifəni refresh edir - 
   * sistem 80% göstərir (40% əvəzinə)
   * 
   * Expected: 2 element tamamlanıbsa 40% göstərməlidir (2/5 = 40%)
   */
  it('BUG: 2 element tamamlanıbsa 40% göstərməlidir (80% deyil)', async () => {
    // User: 2 element tamamlanıb (avatar və bio)
    const userWith2Fields = {
      id: 'test-user-id',
      email: 'test@example.com',
      name: 'Test User',
      avatar: 'https://example.com/avatar.jpg',
      bio: 'Test bio',
      field: '',
      university: '',
      skills: [],
      following: [],
      followers: [],
    };

    // Verify our calculation is correct
    const expectedPercentage = profileCompletion(userWith2Fields);
    expect(expectedPercentage).toBe(40); // 2/5 = 40%

    // Mock session with 2 completed fields
    supabase.auth.getSession.mockResolvedValue({
      data: {
        session: {
          user: {
            id: userWith2Fields.id,
            email: userWith2Fields.email,
            user_metadata: userWith2Fields,
          },
        },
      },
    });

    supabase.auth.onAuthStateChange.mockImplementation((callback) => {
      callback('SIGNED_IN', {
        user: {
          id: userWith2Fields.id,
          email: userWith2Fields.email,
          user_metadata: userWith2Fields,
        },
      });
      return {
        data: { subscription: { unsubscribe: vi.fn() } },
      };
    });

    render(
      <AuthProvider>
        <Dashboard onNavigate={vi.fn()} />
      </AuthProvider>
    );

    // BUG: Sistem 80% göstərə bilər (səhv hesablama)
    // Expected: 40% göstərilməlidir
    
    // Bu assertion FAIL olmalıdır unfixed kodda
    await waitFor(() => {
      const completionText = screen.queryByText(/40%/);
      expect(
        completionText,
        'BUG DETECTED: 2 element tamamlanıbsa 40% göstərilməlidir, amma səhv faiz göstərilir.'
      ).toBeTruthy();
    });

    // Verify 80% is NOT shown (this would be the bug)
    const wrongPercentage = screen.queryByText(/80%/);
    expect(
      wrongPercentage,
      'BUG DETECTED: 2 element üçün 80% göstərilir (səhv), 40% olmalıdır.'
    ).toBeFalsy();
  });

  /**
   * CRITICAL TEST: Bu test UNFIXED kodda FAIL olmalıdır
   * 
   * Scenario 3: İstifadəçi 4 elementi tamamlayıb - sistem 80% göstərməlidir
   * 
   * Expected: 4 element tamamlanıbsa 80% göstərməlidir (4/5 = 80%)
   */
  it('BUG: 4 element tamamlanıbsa 80% göstərməlidir', async () => {
    // User: 4 element tamamlanıb (avatar, bio, field, university)
    const userWith4Fields = {
      id: 'test-user-id',
      email: 'test@example.com',
      name: 'Test User',
      avatar: 'https://example.com/avatar.jpg',
      bio: 'Test bio',
      field: 'Proqramlaşdırma',
      university: 'Test University',
      skills: [],
      following: [],
      followers: [],
    };

    // Verify our calculation is correct
    const expectedPercentage = profileCompletion(userWith4Fields);
    expect(expectedPercentage).toBe(80); // 4/5 = 80%

    // Mock session with 4 completed fields
    supabase.auth.getSession.mockResolvedValue({
      data: {
        session: {
          user: {
            id: userWith4Fields.id,
            email: userWith4Fields.email,
            user_metadata: userWith4Fields,
          },
        },
      },
    });

    supabase.auth.onAuthStateChange.mockImplementation((callback) => {
      callback('SIGNED_IN', {
        user: {
          id: userWith4Fields.id,
          email: userWith4Fields.email,
          user_metadata: userWith4Fields,
        },
      });
      return {
        data: { subscription: { unsubscribe: vi.fn() } },
      };
    });

    render(
      <AuthProvider>
        <Dashboard onNavigate={vi.fn()} />
      </AuthProvider>
    );

    // Expected: 80% göstərilməlidir
    
    // Bu assertion FAIL olmalıdır unfixed kodda
    await waitFor(() => {
      const completionText = screen.queryByText(/80%/);
      expect(
        completionText,
        'BUG DETECTED: 4 element tamamlanıbsa 80% göstərilməlidir, amma göstərilmir.'
      ).toBeTruthy();
    });
  });

  /**
   * Property-Based Test: İstənilən sayda tamamlanmış element üçün 
   * düzgün faiz hesablanmalıdır
   * 
   * Bu test UNFIXED kodda FAIL olmalıdır çünki Dashboard real-time yenilənmir
   * 
   * Scoped to specific bug cases: 2 fields (40%) and 4 fields (80%)
   */
  it('Property: Profil dəyişikliyi üçün göstərici düzgün faizi göstərməlidir (2 və 4 element)', async () => {
    // Test case 1: 2 fields completed (40%)
    const userWith2Fields = {
      id: 'test-user-id',
      email: 'test@example.com',
      name: 'Test User',
      avatar: 'https://example.com/avatar.jpg',
      bio: 'Test bio',
      field: '',
      university: '',
      skills: [],
      following: [],
      followers: [],
    };

    const expectedPercentage2 = profileCompletion(userWith2Fields);
    expect(expectedPercentage2).toBe(40);

    // Mock session
    supabase.auth.getSession.mockResolvedValue({
      data: {
        session: {
          user: {
            id: userWith2Fields.id,
            email: userWith2Fields.email,
            user_metadata: userWith2Fields,
          },
        },
      },
    });

    supabase.auth.onAuthStateChange.mockImplementation((callback) => {
      callback('SIGNED_IN', {
        user: {
          id: userWith2Fields.id,
          email: userWith2Fields.email,
          user_metadata: userWith2Fields,
        },
      });
      return {
        data: { subscription: { unsubscribe: vi.fn() } },
      };
    });

    const { container: container1, unmount: unmount1 } = render(
      <AuthProvider>
        <Dashboard onNavigate={vi.fn()} />
      </AuthProvider>
    );

    // BUG: Dashboard göstəricisi düzgün faizi göstərməyə bilər
    await waitFor(() => {
      const text = container1.textContent;
      expect(
        text.includes('40%'),
        'BUG DETECTED: 2 element üçün 40% göstərilməlidir'
      ).toBe(true);
    });

    unmount1();

    // Test case 2: 4 fields completed (80%)
    const userWith4Fields = {
      id: 'test-user-id-2',
      email: 'test2@example.com',
      name: 'Test User 2',
      avatar: 'https://example.com/avatar.jpg',
      bio: 'Test bio',
      field: 'Proqramlaşdırma',
      university: 'Test University',
      skills: [],
      following: [],
      followers: [],
    };

    const expectedPercentage4 = profileCompletion(userWith4Fields);
    expect(expectedPercentage4).toBe(80);

    // Mock session
    supabase.auth.getSession.mockResolvedValue({
      data: {
        session: {
          user: {
            id: userWith4Fields.id,
            email: userWith4Fields.email,
            user_metadata: userWith4Fields,
          },
        },
      },
    });

    supabase.auth.onAuthStateChange.mockImplementation((callback) => {
      callback('SIGNED_IN', {
        user: {
          id: userWith4Fields.id,
          email: userWith4Fields.email,
          user_metadata: userWith4Fields,
        },
      });
      return {
        data: { subscription: { unsubscribe: vi.fn() } },
      };
    });

    const { container: container2 } = render(
      <AuthProvider>
        <Dashboard onNavigate={vi.fn()} />
      </AuthProvider>
    );

    // BUG: Dashboard göstəricisi düzgün faizi göstərməyə bilər
    await waitFor(() => {
      const text = container2.textContent;
      expect(
        text.includes('80%'),
        'BUG DETECTED: 4 element üçün 80% göstərilməlidir'
      ).toBe(true);
    });
  });
});
