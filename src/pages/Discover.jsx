import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { DB, initials, addNotification } from '../services/db';
import { supabase } from '../services/supabaseClient';
import { Icon } from '@iconify/react';
import ConfirmModal from '../components/common/ConfirmModal';
import Button from '../components/common/Button';
import ShowcaseCard from '../components/marketplace/ShowcaseCard';
import ShowcaseFormModal from '../components/marketplace/ShowcaseFormModal';
import ShowcaseDetailModal from '../components/marketplace/ShowcaseDetailModal';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { useScrollLock } from '../hooks/useScrollLock';
import { useTranslation } from 'react-i18next';
import EmptyState from '../components/common/EmptyState';
import { marketplaceService, filterBySearch, filterByCategory, sortProjects } from '../services/marketplaceService';

function translateField(field, t) {
    const map = {
        'Proqramlaşdırma': t('auth.fields.programming'),
        'Dizayn': t('auth.fields.design'),
        'Marketinq': t('auth.fields.marketing'),
        'Digər': t('auth.fields.other'),
    };
    return map[field] || field;
}

function translateLevel(level, t) {
    const map = {
        'Başlanğıc': t('discover.levels.beginner'),
        'Orta': t('discover.levels.intermediate'),
        'Qabaqcıl': t('discover.levels.advanced'),
    };
    return map[level] || level;
}

export default function Discover({ onNavigate }) {
    const { currentUser, setCurrentUser } = useAuth();
    const { t } = useTranslation();

    // ── Tab state ─────────────────────────────────────────────────────────
    const [tab, setTab] = useState('people');

    // ── People tab state ──────────────────────────────────────────────────
    const [users, setUsers] = useState([]);
    const [search, setSearch] = useState('');

    // ── Marketplace tab state ─────────────────────────────────────────────
    const [marketplaceProjects, setMarketplaceProjects] = useState([]);
    const [marketplaceLoading, setMarketplaceLoading] = useState(false);
    const [marketplaceSearch, setMarketplaceSearch] = useState('');
    const [marketplaceCategoryFilter, setMarketplaceCategoryFilter] = useState('all');
    const [marketplaceSortBy, setMarketplaceSortBy] = useState('newest');
    const [showAddModal, setShowAddModal] = useState(false);
    const [editingProject, setEditingProject] = useState(null);
    const [detailProject, setDetailProject] = useState(null);
    const [userStarredIds, setUserStarredIds] = useState(new Set());
    const [projectToDeleteId, setProjectToDeleteId] = useState(null);

    // ── Toast ─────────────────────────────────────────────────────────────
    const [toast, setToast] = useState(null);

    useScrollLock(!!projectToDeleteId || !!showAddModal || !!editingProject || !!detailProject);

    const showToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    // ── Fetch users ───────────────────────────────────────────────────────
    useEffect(() => {
        const fetchUsers = async () => {
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .neq('id', currentUser?.id);

            if (!error && data) {
                setUsers(data);
                localStorage.setItem('lu_users', JSON.stringify(data));
            } else {
                setUsers(DB.get('users').filter(u => u.id !== currentUser?.id));
            }
        };
        fetchUsers();
    }, [currentUser?.id]);

    // ── Fetch marketplace projects ────────────────────────────────────────
    useEffect(() => {
        if (tab !== 'projects') return;
        const fetchMarketplace = async () => {
            setMarketplaceLoading(true);
            try {
                const projects = await marketplaceService.getAll();
                setMarketplaceProjects(projects);
                if (currentUser?.id) {
                    const ids = await marketplaceService.getUserStarredIds(currentUser.id);
                    setUserStarredIds(new Set(ids));
                }
            } finally {
                setMarketplaceLoading(false);
            }
        };
        fetchMarketplace();
    }, [tab, currentUser?.id]);

    // ── People handlers ───────────────────────────────────────────────────
    const handleFollow = async (targetId) => {
        if (!currentUser) return;

        const targetIdx = users.findIndex(u => u.id === targetId);
        if (targetIdx === -1) return;

        const targetUser = users[targetIdx];
        const isFollowing = currentUser.following?.includes(targetId);

        const newMyFollowing = isFollowing
            ? (currentUser.following || []).filter(id => id !== targetId)
            : [...(currentUser.following || []).filter(id => id !== targetId), targetId];

        const newTargetFollowers = isFollowing
            ? (targetUser.followers || []).filter(id => id !== currentUser.id)
            : [...(targetUser.followers || []).filter(id => id !== currentUser.id), currentUser.id];

        const newUsers = [...users];
        newUsers[targetIdx] = { ...targetUser, followers: newTargetFollowers };
        setUsers(newUsers);
        setCurrentUser(prev => ({ ...prev, following: newMyFollowing }));

        const localUsers = DB.get('users');
        const lMeIdx = localUsers.findIndex(u => u.id === currentUser.id);
        const lTargetIdx = localUsers.findIndex(u => u.id === targetId);
        if (lMeIdx !== -1) localUsers[lMeIdx].following = newMyFollowing;
        if (lTargetIdx !== -1) localUsers[lTargetIdx].followers = newTargetFollowers;
        DB.set('users', localUsers);

        try {
            await supabase.from('profiles').update({ following: newMyFollowing }).eq('id', currentUser.id);
            supabase.from('profiles').update({ followers: newTargetFollowers }).eq('id', targetId);

            if (!isFollowing) {
                addNotification({
                    toUserId: targetId,
                    fromUserId: currentUser.id,
                    type: 'follow',
                    text: 'sizi izləməyə başladı',
                    route: 'profile',
                    routeParams: { userId: currentUser.id },
                });
            }
        } catch (err) {
            console.error('Follow update error:', err);
        }
    };

    const handleMessage = (targetUserId) => {
        onNavigate('messages', { userId: targetUserId });
    };

    const handleViewProfile = (targetUserId) => {
        onNavigate('profile', { userId: targetUserId });
    };

    // ── Marketplace handlers ──────────────────────────────────────────────
    const handleMarketplaceStar = async (projectId) => {
        if (!currentUser) return;
        const isCurrentlyStarred = userStarredIds.has(projectId);

        const newStarredIds = new Set(userStarredIds);
        if (isCurrentlyStarred) {
            newStarredIds.delete(projectId);
        } else {
            newStarredIds.add(projectId);
        }
        setUserStarredIds(newStarredIds);
        setMarketplaceProjects(prev => prev.map(p =>
            p.id === projectId
                ? { ...p, starsCount: isCurrentlyStarred ? p.starsCount - 1 : p.starsCount + 1 }
                : p
        ));

        try {
            if (isCurrentlyStarred) {
                await marketplaceService.unstar(projectId, currentUser.id);
            } else {
                await marketplaceService.star(projectId, currentUser.id);
            }
        } catch (err) {
            setUserStarredIds(userStarredIds);
            setMarketplaceProjects(prev => prev.map(p =>
                p.id === projectId
                    ? { ...p, starsCount: isCurrentlyStarred ? p.starsCount + 1 : p.starsCount - 1 }
                    : p
            ));
            showToast(t('marketplace.error.generic'), 'error');
        }
    };

    const handleMarketplaceDelete = (projectId) => {
        setProjectToDeleteId('marketplace:' + projectId);
    };

    const confirmMarketplaceDelete = async (projectId) => {
        try {
            await marketplaceService.delete(projectId);
            setMarketplaceProjects(prev => prev.filter(p => p.id !== projectId));
            showToast(t('marketplace.success.deleted'), 'success');
        } catch (err) {
            showToast(t('marketplace.error.generic'), 'error');
        }
        setProjectToDeleteId(null);
    };

    const confirmDelete = async () => {
        if (typeof projectToDeleteId === 'string' && projectToDeleteId.startsWith('marketplace:')) {
            const mpId = projectToDeleteId.replace('marketplace:', '');
            await confirmMarketplaceDelete(mpId);
            return;
        }
        setProjectToDeleteId(null);
    };

    const handleMarketplaceSubmit = async (data) => {
        try {
            if (editingProject) {
                const updated = await marketplaceService.update(editingProject.id, data);
                setMarketplaceProjects(prev => prev.map(p => p.id === updated.id ? updated : p));
                setEditingProject(null);
                showToast(t('marketplace.success.updated'), 'success');
            } else {
                const created = await marketplaceService.create(data, currentUser.id);
                setMarketplaceProjects(prev => [created, ...prev]);
                setShowAddModal(false);
                showToast(t('marketplace.success.created'), 'success');
            }
        } catch (err) {
            showToast(t('marketplace.error.generic'), 'error');
        }
    };

    // ── Computed ──────────────────────────────────────────────────────────
    const filteredUsers = users.filter(u => {
        return u.name.toLowerCase().includes(search.toLowerCase()) ||
            u.field?.toLowerCase().includes(search.toLowerCase()) ||
            u.skills?.some(s => s.n?.toLowerCase().includes(search.toLowerCase()));
    });

    const filteredMarketplaceProjects = sortProjects(
        filterByCategory(
            filterBySearch(marketplaceProjects, marketplaceSearch),
            marketplaceCategoryFilter
        ),
        marketplaceSortBy
    );

    // ── Badge helpers ─────────────────────────────────────────────────────
    const getLevelBadge = (level) => {
        switch (level) {
            case 'Qabaqcıl': return 'bg-emerald-500/10 text-emerald-500';
            case 'Orta': return 'bg-blue-500/10 text-blue-500';
            case 'Başlanğıc': return 'bg-amber-500/10 text-amber-500';
            default: return 'bg-neutral-500/10 text-neutral-500';
        }
    };

    // ─────────────────────────────────────────────────────────────────────
    return (
        <>
            {/* Toast */}
            {toast && (
                <div className={`fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-[200] px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-sm font-semibold anim-up transition-all ${
                    toast.type === 'success' ? 'bg-emerald-500 text-white' :
                    toast.type === 'info' ? 'bg-neutral-800 text-white' :
                    'bg-red-500 text-white'
                }`}>
                    <Icon icon={toast.type === 'success' ? 'mdi:check-circle' : toast.type === 'info' ? 'mdi:information' : 'mdi:alert-circle'} className="text-lg shrink-0" />
                    {toast.message}
                </div>
            )}

            <div className="max-w-7xl mx-auto px-4 sm:px-6 anim-up">
                {/* ── Header ── */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 gap-6">
                    <div>
                        <h1 className="text-4xl font-bold text-neutral-900 dark:text-white mb-2 tracking-tight">
                            {t('discover.title')}
                        </h1>
                        <p className="text-neutral-500 text-base font-light">
                            {tab === 'people' ? t('discover.peopleDesc') : t('marketplace.tabDesc')}
                        </p>
                    </div>

                    <div className="flex flex-col sm:items-end gap-6 w-full sm:w-auto">
                        {/* ── 2-tab toggle ── */}
                        <div className="relative flex p-1 bg-black/5 dark:bg-white/5 rounded-xl border border-black/5 dark:border-white/5 shadow-inner">
                            <div
                                className="absolute top-1 bottom-1 w-[calc(50%-4px)] bg-white dark:bg-[#1a1a1a] rounded-lg shadow-xl border border-black/5 dark:border-white/5 transition-transform duration-300 ease-in-out"
                                style={{ transform: tab === 'people' ? 'translateX(0)' : 'translateX(calc(100% + 8px))' }}
                            />
                            <button
                                onClick={() => setTab('people')}
                                className={`relative z-10 px-8 py-2.5 rounded-lg text-sm font-bold transition-colors duration-300 w-1/2 ${tab === 'people' ? 'text-neutral-900 dark:text-white' : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300'}`}
                            >
                                {t('discover.people')}
                            </button>
                            <button
                                onClick={() => setTab('projects')}
                                className={`relative z-10 px-8 py-2.5 rounded-lg text-sm font-bold transition-colors duration-300 w-1/2 ${tab === 'projects' ? 'text-neutral-900 dark:text-white' : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300'}`}
                            >
                                {t('discover.projects')}
                            </button>
                        </div>

                        {/* Add project button — only on projects tab */}
                        {tab === 'projects' && (
                            <Button
                                onClick={() => setShowAddModal(true)}
                                variant="primary"
                                size="md"
                                className="shadow-lg shadow-brand-500/20 anim-up"
                            >
                                <Icon icon="mdi:plus" className="text-lg" /> {t('marketplace.addProject')}
                            </Button>
                        )}
                    </div>
                </div>

                {/* ── Search / filters ── */}
                {tab === 'people' && (
                    <div className="flex flex-col lg:flex-row gap-4 mb-12">
                        <div className="flex-1 relative group">
                            <Icon icon="mdi:magnify" className="absolute left-5 top-1/2 -translate-y-1/2 text-neutral-400 text-xl group-focus-within:text-brand-500 transition-colors" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder={t('discover.searchPlaceholder')}
                                className="w-full bg-white dark:bg-[#0a0a0a] border border-black/8 dark:border-white/10 rounded-2xl pl-14 pr-6 py-4 text-sm text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-600 focus:outline-none focus:border-brand-500/50 transition-all shadow-sm"
                            />
                        </div>
                    </div>
                )}

                {tab === 'projects' && (
                    <div className="flex flex-col sm:flex-row gap-3 mb-8">
                        <div className="flex-1 relative group">
                            <Icon icon="mdi:magnify" className="absolute left-5 top-1/2 -translate-y-1/2 text-neutral-400 text-xl group-focus-within:text-brand-500 transition-colors" />
                            <input
                                type="text"
                                value={marketplaceSearch}
                                onChange={(e) => setMarketplaceSearch(e.target.value)}
                                placeholder={t('discover.searchPlaceholder')}
                                className="w-full bg-white dark:bg-[#0a0a0a] border border-black/8 dark:border-white/10 rounded-2xl pl-14 pr-6 py-4 text-sm text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-600 focus:outline-none focus:border-brand-500/50 transition-all shadow-sm"
                            />
                        </div>
                        <select
                            value={marketplaceCategoryFilter}
                            onChange={(e) => setMarketplaceCategoryFilter(e.target.value)}
                            className="bg-white dark:bg-[#0a0a0a] border border-black/8 dark:border-white/10 rounded-2xl px-4 py-4 text-sm text-neutral-700 dark:text-neutral-300 focus:outline-none focus:border-brand-500/50 transition-all"
                        >
                            <option value="all">{t('marketplace.filter.allCategories')}</option>
                            <option value="Web">Web</option>
                            <option value="Mobile">Mobile</option>
                            <option value="AI/ML">AI/ML</option>
                            <option value="Tool">Tool</option>
                            <option value="Game">Game</option>
                            <option value="Other">Other</option>
                        </select>
                        <select
                            value={marketplaceSortBy}
                            onChange={(e) => setMarketplaceSortBy(e.target.value)}
                            className="bg-white dark:bg-[#0a0a0a] border border-black/8 dark:border-white/10 rounded-2xl px-4 py-4 text-sm text-neutral-700 dark:text-neutral-300 focus:outline-none focus:border-brand-500/50 transition-all"
                        >
                            <option value="newest">{t('marketplace.sort.newest')}</option>
                            <option value="stars">{t('marketplace.sort.stars')}</option>
                            <option value="views">{t('marketplace.sort.views')}</option>
                        </select>
                    </div>
                )}

                {/* ── Content ── */}
                {tab === 'people' ? (
                    filteredUsers.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            {filteredUsers.map((u, i) => {
                                const isFollowing = currentUser?.following?.includes(u.id);
                                return (
                                    <div
                                        key={u.id}
                                        className="bg-white dark:bg-[#0a0a0a]/60 backdrop-blur-xl border border-black/8 dark:border-white/10 rounded-[36px] p-5 sm:p-7 anim-up flex flex-col group hover:border-brand-500/30 transition-all duration-500 shadow-sm hover:shadow-2xl"
                                        style={{ animationDelay: `${i * 0.05}s` }}
                                    >
                                        <div className="flex items-start justify-between mb-6 gap-3">
                                            <div className="flex items-center gap-4 min-w-0 flex-1">
                                                <div className={`w-16 h-16 rounded-full bg-gradient-to-br ${u.grad} flex items-center justify-center text-xl font-bold shrink-0 shadow-lg shadow-black/10 ring-4 ring-white dark:ring-white/5`}>
                                                    {u.avatar ? <img src={u.avatar} className="w-full h-full object-cover rounded-full" alt={u.name} /> : initials(u.name)}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <h3 className="text-lg font-bold text-neutral-900 dark:text-white group-hover:text-brand-500 transition-colors leading-tight truncate">{u.name}</h3>
                                                    <p className="text-[11px] text-neutral-500 font-semibold uppercase tracking-wider mt-1 truncate">{u.university}</p>
                                                </div>
                                            </div>
                                            <span className={`px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest shrink-0 ${getLevelBadge(u.level)}`}>
                                                {translateLevel(u.level, t)}
                                            </span>
                                        </div>

                                        <div className="mb-4">
                                            <p className="text-[11px] font-bold text-neutral-400 uppercase tracking-widest mb-2">{translateField(u.field, t)}</p>
                                            <p className="text-[13px] text-neutral-600 dark:text-neutral-400 font-normal leading-relaxed line-clamp-2 h-10">
                                                {u.bio || t('profile.noBio')}
                                            </p>
                                        </div>

                                        <div className="flex flex-wrap gap-2 mb-8 flex-1 content-start">
                                            {u.skills?.slice(0, 4).map((sk, si) => (
                                                <span key={si} className="px-2.5 py-1 bg-black/[0.04] dark:bg-white/[0.04] border border-black/5 dark:border-white/5 rounded-lg text-[10px] font-bold text-neutral-500 dark:text-neutral-400 group-hover:border-brand-500/20 transition-colors">
                                                    {sk.n}
                                                </span>
                                            ))}
                                        </div>

                                        <div className="flex items-center gap-3">
                                            <Button onClick={() => handleViewProfile(u.id)} variant="secondary" size="sm" className="flex-1 py-3">
                                                {t('discover.profile')}
                                            </Button>
                                            <Button onClick={() => handleMessage(u.id)} variant="ghost" size="sm" className="!w-11 !h-11 !p-0 !rounded-2xl">
                                                <Icon icon="mdi:chat-processing-outline" className="text-xl" />
                                            </Button>
                                            <Button onClick={() => handleFollow(u.id)} variant={isFollowing ? 'secondary' : 'ghost'} size="sm" className="!w-11 !h-11 !p-0 !rounded-2xl">
                                                <Icon icon={isFollowing ? 'mdi:account-check' : 'mdi:account-plus-outline'} className="text-xl" />
                                            </Button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="py-20 flex justify-center">
                            <EmptyState
                                icon="mdi:account-search-outline"
                                title={t('discover.noUsersTitle')}
                                description={t('discover.noUsersDesc')}
                                actionLabel={t('discover.clearFilters')}
                                onAction={() => setSearch('')}
                            />
                        </div>
                    )
                ) : (
                    /* ── Marketplace (Projects tab) ── */
                    marketplaceLoading ? (
                        <div className="flex justify-center py-20">
                            <LoadingSpinner />
                        </div>
                    ) : filteredMarketplaceProjects.length === 0 ? (
                        <div className="py-20 flex justify-center">
                            <EmptyState
                                icon="mdi:storefront-outline"
                                title={marketplaceSearch || marketplaceCategoryFilter !== 'all' ? t('marketplace.empty.searchTitle') : t('marketplace.empty.title')}
                                description={marketplaceSearch || marketplaceCategoryFilter !== 'all' ? t('marketplace.empty.searchDesc') : t('marketplace.empty.desc')}
                            />
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
                            {filteredMarketplaceProjects.map((project, i) => (
                                <ShowcaseCard
                                    key={project.id}
                                    project={project}
                                    isStarred={userStarredIds.has(project.id)}
                                    isOwner={project.authorId === currentUser?.id}
                                    currentUser={currentUser}
                                    onStar={handleMarketplaceStar}
                                    onEdit={(p) => setEditingProject(p)}
                                    onDelete={handleMarketplaceDelete}
                                    onClick={(p) => setDetailProject(p)}
                                    onNavigate={onNavigate}
                                    style={{ animationDelay: `${i * 0.05}s` }}
                                />
                            ))}
                        </div>
                    )
                )}
            </div>

            {/* ── Modals ── */}
            {projectToDeleteId && (
                <ConfirmModal
                    title={t('marketplace.card.delete')}
                    message={t('newProject.deleteConfirm')}
                    confirmText={t('post.confirmDelete')}
                    cancelText={t('post.cancel')}
                    onConfirm={confirmDelete}
                    onCancel={() => setProjectToDeleteId(null)}
                />
            )}

            {(showAddModal || editingProject) && (
                <ShowcaseFormModal
                    mode={editingProject ? 'edit' : 'add'}
                    initialData={editingProject || undefined}
                    onSubmit={handleMarketplaceSubmit}
                    onClose={() => { setShowAddModal(false); setEditingProject(null); }}
                />
            )}

            {detailProject && (
                <ShowcaseDetailModal
                    project={detailProject}
                    isStarred={userStarredIds.has(detailProject.id)}
                    currentUser={currentUser}
                    onStar={handleMarketplaceStar}
                    onClose={() => setDetailProject(null)}
                    onNavigate={onNavigate}
                />
            )}
        </>
    );
}
