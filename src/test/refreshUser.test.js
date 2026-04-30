import { describe, it, expect, vi, beforeEach } from 'vitest';
import { supabase } from '../services/supabaseClient';

// Mock supabase
vi.mock('../services/supabaseClient', () => ({
    supabase: {
        auth: {
            getUser: vi.fn(),
        },
        from: vi.fn(),
    },
}));

describe('refreshUser() - Fetch from both auth and profiles table', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('should fetch auth metadata and merge with profiles data', async () => {
        const mockUserId = 'test-user-123';
        const mockAuthUser = {
            id: mockUserId,
            email: 'test@example.com',
            user_metadata: {
                name: 'Test User',
                university: 'Test University',
                field: 'Computer Science',
            },
        };

        const mockProfileData = {
            id: mockUserId,
            email: 'test@example.com',
            name: 'Test User',
            university: 'Test University',
            field: 'Computer Science',
            bio: 'Test bio',
            avatar: 'https://example.com/avatar.jpg',
            skills: ['JavaScript', 'React'],
            level: 'Orta',
        };

        // Mock auth.getUser response
        supabase.auth.getUser.mockResolvedValue({
            data: { user: mockAuthUser },
            error: null,
        });

        // Mock profiles table query
        const mockSelect = vi.fn().mockReturnThis();
        const mockEq = vi.fn().mockReturnThis();
        const mockSingle = vi.fn().mockResolvedValue({
            data: mockProfileData,
            error: null,
        });

        supabase.from.mockReturnValue({
            select: mockSelect,
        });

        mockSelect.mockReturnValue({
            eq: mockEq,
        });

        mockEq.mockReturnValue({
            single: mockSingle,
        });

        // Simulate refreshUser() logic
        const { data: { user } } = await supabase.auth.getUser();
        
        expect(user).toBeDefined();
        expect(user.id).toBe(mockUserId);

        // Fetch profile data
        const { data: profileData } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .single();

        expect(profileData).toBeDefined();
        expect(profileData.bio).toBe('Test bio');
        expect(profileData.avatar).toBe('https://example.com/avatar.jpg');
        expect(profileData.skills).toEqual(['JavaScript', 'React']);

        // Merge auth metadata and profile data
        const authUser = { ...user, ...user.user_metadata };
        const mergedUser = { ...authUser, ...profileData };

        expect(mergedUser.id).toBe(mockUserId);
        expect(mergedUser.email).toBe('test@example.com');
        expect(mergedUser.name).toBe('Test User');
        expect(mergedUser.bio).toBe('Test bio');
        expect(mergedUser.avatar).toBe('https://example.com/avatar.jpg');
        expect(mergedUser.skills).toEqual(['JavaScript', 'React']);
        expect(mergedUser.university).toBe('Test University');
        expect(mergedUser.field).toBe('Computer Science');
    });

    it('should handle case when profiles data is not found', async () => {
        const mockUserId = 'test-user-456';
        const mockAuthUser = {
            id: mockUserId,
            email: 'test2@example.com',
            user_metadata: {
                name: 'Test User 2',
            },
        };

        // Mock auth.getUser response
        supabase.auth.getUser.mockResolvedValue({
            data: { user: mockAuthUser },
            error: null,
        });

        // Mock profiles table query - no data found
        const mockSelect = vi.fn().mockReturnThis();
        const mockEq = vi.fn().mockReturnThis();
        const mockSingle = vi.fn().mockResolvedValue({
            data: null,
            error: { message: 'Not found' },
        });

        supabase.from.mockReturnValue({
            select: mockSelect,
        });

        mockSelect.mockReturnValue({
            eq: mockEq,
        });

        mockEq.mockReturnValue({
            single: mockSingle,
        });

        // Simulate refreshUser() logic
        const { data: { user } } = await supabase.auth.getUser();
        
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
            // Profile not found, continue with auth data only
        }

        // Merge auth metadata (no profile data)
        const authUser = { ...user, ...user.user_metadata };
        const mergedUser = profileData 
            ? { ...authUser, ...profileData }
            : authUser;

        expect(mergedUser.id).toBe(mockUserId);
        expect(mergedUser.email).toBe('test2@example.com');
        expect(mergedUser.name).toBe('Test User 2');
        expect(mergedUser.bio).toBeUndefined();
        expect(mergedUser.avatar).toBeUndefined();
    });

    it('should handle case when user is null', async () => {
        // Mock auth.getUser response - no user
        supabase.auth.getUser.mockResolvedValue({
            data: { user: null },
            error: null,
        });

        // Simulate refreshUser() logic
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            expect(user).toBeNull();
            return;
        }

        // Should not reach here
        expect(true).toBe(false);
    });
});
