import React, { useState, useEffect, useRef } from 'react';
import { Icon } from '@iconify/react';
import { useTranslation } from 'react-i18next';

/**
 * ShowcaseCard — displays a single showcase project in the marketplace grid.
 *
 * Props:
 *   project      — ShowcaseProject object
 *   isStarred    — boolean
 *   isOwner      — boolean
 *   currentUser  — User | null
 *   onStar(projectId)          — called when star button clicked (authenticated)
 *   onEdit(project)            — called when "Edit" is chosen from options menu
 *   onDelete(projectId)        — called when "Delete" is chosen from options menu
 *   onClick(project)           — called when card body is clicked
 *   onNavigate(route, params)  — navigation callback
 */
export default function ShowcaseCard({
  project,
  isStarred,
  isOwner,
  currentUser,
  onStar,
  onEdit,
  onDelete,
  onClick,
  onNavigate,
}) {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  // Close options menu when clicking outside
  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const handleCardClick = () => {
    onClick(project);
  };

  const handleStarClick = (e) => {
    e.stopPropagation();
    if (!currentUser) {
      onNavigate('login');
    } else {
      onStar(project.id);
    }
  };

  const handleGitHubClick = (e) => {
    e.stopPropagation();
  };

  const handleOwnerClick = (e) => {
    e.stopPropagation();
    onNavigate('profile', { userId: project.authorId });
  };

  const handleMenuToggle = (e) => {
    e.stopPropagation();
    setMenuOpen((prev) => !prev);
  };

  const handleEdit = (e) => {
    e.stopPropagation();
    setMenuOpen(false);
    onEdit(project);
  };

  const handleDelete = (e) => {
    e.stopPropagation();
    setMenuOpen(false);
    onDelete(project.id);
  };

  // Derive author initials for avatar placeholder
  const authorInitials = project.author?.name
    ? project.author.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : '?';

  const thumbnail = project.images?.[0];
  const tags = Array.isArray(project.tags) ? project.tags.slice(0, 3) : [];

  return (
    <div
      className="bg-[#0a0a0a]/40 backdrop-blur-xl border border-white/10 rounded-[40px] p-5 group hover:border-brand-500/30 transition-all duration-500 shadow-sm hover:shadow-2xl anim-up flex flex-col cursor-pointer"
      onClick={handleCardClick}
    >
      {/* Thumbnail */}
      {thumbnail ? (
        <img
          src={thumbnail}
          alt={project.title}
          className="w-full h-44 object-cover rounded-2xl mb-4"
        />
      ) : (
        <div className="w-full h-44 rounded-2xl mb-4 bg-gradient-to-br from-brand-500/20 to-purple-500/20 flex items-center justify-center border border-white/5">
          <Icon icon="mdi:folder-outline" className="text-5xl text-white/20" />
        </div>
      )}

      {/* Title */}
      <h3 className="font-bold text-white text-base leading-snug mb-1 line-clamp-1">
        {project.title}
      </h3>

      {/* Short description */}
      <p className="text-sm text-neutral-400 line-clamp-2 leading-relaxed mb-4 flex-1">
        {project.shortDescription}
      </p>

      {/* Tags */}
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {tags.map((tag) => (
            <span
              key={tag}
              className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-white/5 border border-white/10 text-neutral-400"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Owner row */}
      <button
        type="button"
        onClick={handleOwnerClick}
        className="flex items-center gap-2 mb-4 w-fit group/owner"
      >
        {project.author?.avatar ? (
          <img
            src={project.author.avatar}
            alt={project.author.name}
            className="w-7 h-7 rounded-full object-cover shrink-0"
          />
        ) : (
          <div
            className={`w-7 h-7 rounded-full bg-gradient-to-br ${
              project.author?.grad || 'from-brand-500 to-purple-500'
            } flex items-center justify-center text-[10px] font-bold text-white shrink-0`}
          >
            {authorInitials}
          </div>
        )}
        <span className="text-xs text-neutral-400 font-medium group-hover/owner:text-white transition-colors truncate max-w-[120px]">
          {project.author?.name}
        </span>
      </button>

      {/* Bottom row: stats + actions */}
      <div className="flex items-center justify-between gap-2 mt-auto">
        {/* Stats */}
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-xs text-neutral-500">
            <Icon icon="mdi:star" className="text-amber-500/70 text-sm" />
            {project.starsCount ?? 0}
          </span>
          <span className="flex items-center gap-1 text-xs text-neutral-500">
            <Icon icon="mdi:eye-outline" className="text-sm" />
            {project.viewsCount ?? 0}
          </span>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1">
          {/* GitHub button */}
          {project.githubUrl && (
            <a
              href={project.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleGitHubClick}
              className="w-8 h-8 flex items-center justify-center rounded-xl text-neutral-400 hover:text-white hover:bg-white/10 transition-all"
              aria-label={t('marketplace.card.github')}
            >
              <Icon icon="mdi:github" className="text-lg" />
            </a>
          )}

          {/* Star button */}
          <button
            type="button"
            onClick={handleStarClick}
            className={`w-8 h-8 flex items-center justify-center rounded-xl transition-all ${
              isStarred
                ? 'text-amber-400 hover:bg-amber-500/10'
                : 'text-neutral-400 hover:text-amber-400 hover:bg-white/10'
            }`}
            aria-label={isStarred ? 'Unstar' : 'Star'}
          >
            <Icon
              icon={isStarred ? 'mdi:star' : 'mdi:star-outline'}
              className="text-lg"
            />
          </button>

          {/* Owner options menu */}
          {isOwner && (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={handleMenuToggle}
                className="w-8 h-8 flex items-center justify-center rounded-xl text-neutral-400 hover:text-white hover:bg-white/10 transition-all"
                aria-label="Options"
              >
                <Icon icon="mdi:dots-vertical" className="text-lg" />
              </button>

              {menuOpen && (
                <div
                  className="absolute right-0 bottom-full mb-1 w-36 bg-neutral-900 border border-white/10 rounded-xl shadow-2xl overflow-hidden z-20"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={handleEdit}
                    className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-semibold text-neutral-300 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    <Icon icon="mdi:pencil-outline" className="text-sm" />
                    {t('marketplace.card.edit')}
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-semibold text-red-400 hover:text-white hover:bg-red-500/10 transition-colors"
                  >
                    <Icon icon="mdi:delete-outline" className="text-sm" />
                    {t('marketplace.card.delete')}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
