import React, { useState, useEffect } from 'react';
import { Icon } from '@iconify/react';
import { useTranslation } from 'react-i18next';
import {
  marketplaceService,
  incrementViewCount,
  galleryNextIndex,
  galleryPrevIndex,
} from '../../services/marketplaceService';
import { useScrollLock } from '../../hooks/useScrollLock';

/**
 * ShowcaseDetailModal — full-screen detail view for a showcase project.
 *
 * Props:
 *   project      — ShowcaseProject object
 *   isStarred    — boolean
 *   currentUser  — User | null
 *   onStar(projectId)          — called when star toggled
 *   onClose()                  — close modal
 *   onNavigate(route, params)  — navigation callback
 */
export default function ShowcaseDetailModal({
  project,
  isStarred,
  currentUser,
  onStar,
  onClose,
  onNavigate,
}) {
  const { t } = useTranslation();

  // ── Internal state ────────────────────────────────────────────────────
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [localViewsCount, setLocalViewsCount] = useState(project.viewsCount);
  const [localStarsCount, setLocalStarsCount] = useState(project.starsCount);
  const [localIsStarred, setLocalIsStarred] = useState(isStarred);

  // Lock body scroll while modal is open
  useScrollLock(true);

  // ── On mount: increment view count ───────────────────────────────────
  useEffect(() => {
    // Fire and forget — don't block rendering on this
    marketplaceService.incrementViews(project.id);
    setLocalViewsCount(incrementViewCount(project.viewsCount));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Derived values ────────────────────────────────────────────────────
  const images = Array.isArray(project.images) ? project.images : [];
  const hasMultipleImages = images.length > 1;
  const tags = Array.isArray(project.tags) ? project.tags : [];

  const authorInitials = project.author?.name
    ? project.author.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : '?';

  // ── Handlers ──────────────────────────────────────────────────────────
  const handlePrev = (e) => {
    e.stopPropagation();
    setGalleryIndex(galleryPrevIndex(galleryIndex, images.length));
  };

  const handleNext = (e) => {
    e.stopPropagation();
    setGalleryIndex(galleryNextIndex(galleryIndex, images.length));
  };

  const handleStarClick = () => {
    if (!currentUser) {
      onNavigate('login');
      return;
    }
    const nowStarred = !localIsStarred;
    setLocalIsStarred(nowStarred);
    setLocalStarsCount((prev) => (nowStarred ? prev + 1 : prev - 1));
    onStar(project.id);
  };

  const handleAuthorClick = () => {
    onNavigate('profile', { userId: project.authorId });
  };

  // ── Render ────────────────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="bg-[#0a0a0a] border border-white/10 rounded-[32px] p-6 sm:p-8 max-w-2xl w-full relative z-10 overflow-y-auto max-h-[90vh]">
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white transition-all text-xl leading-none z-20"
        >
          ×
        </button>

        {/* ── Image gallery ── */}
        <div className="mb-6">
          {images.length > 0 ? (
            <div className="relative">
              <img
                src={images[galleryIndex]}
                alt={`${project.title} screenshot ${galleryIndex + 1}`}
                className="w-full h-64 object-cover rounded-2xl"
              />

              {/* Prev / Next arrows */}
              {hasMultipleImages && (
                <>
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Previous image"
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full bg-black/50 hover:bg-black/70 text-white transition-all backdrop-blur-sm"
                  >
                    <Icon icon="mdi:chevron-left" className="text-xl" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Next image"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full bg-black/50 hover:bg-black/70 text-white transition-all backdrop-blur-sm"
                  >
                    <Icon icon="mdi:chevron-right" className="text-xl" />
                  </button>
                </>
              )}
            </div>
          ) : (
            /* No images placeholder */
            <div className="w-full h-64 rounded-2xl bg-gradient-to-br from-brand-500/20 to-purple-500/20 flex items-center justify-center border border-white/5">
              <Icon icon="mdi:folder-outline" className="text-6xl text-white/20" />
            </div>
          )}

          {/* Image counter */}
          {images.length > 0 && (
            <p className="text-center text-xs text-neutral-500 mt-2">
              {galleryIndex + 1} / {images.length}
            </p>
          )}
        </div>

        {/* ── Content ── */}
        <div className="flex flex-col gap-4">
          {/* 1. Title */}
          <h2 className="text-2xl font-bold text-white leading-snug">
            {project.title}
          </h2>

          {/* 2. Description */}
          <p className="text-sm text-neutral-300 leading-relaxed whitespace-pre-line">
            {project.fullDescription || project.shortDescription}
          </p>

          {/* 3. Tags */}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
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

          {/* 4. Category */}
          {project.category && (
            <div>
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-brand-500/10 border border-brand-500/20 text-brand-400">
                {project.category}
              </span>
            </div>
          )}

          {/* 5. Author row */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleAuthorClick}
              className="flex items-center gap-2.5 group/author"
            >
              {project.author?.avatar ? (
                <img
                  src={project.author.avatar}
                  alt={project.author.name}
                  className="w-8 h-8 rounded-full object-cover shrink-0"
                />
              ) : (
                <div
                  className={`w-8 h-8 rounded-full bg-gradient-to-br ${
                    project.author?.grad || 'from-brand-500 to-purple-500'
                  } flex items-center justify-center text-[11px] font-bold text-white shrink-0`}
                >
                  {authorInitials}
                </div>
              )}
              <span className="text-sm text-neutral-400 font-medium group-hover/author:text-white transition-colors">
                {project.author?.name}
              </span>
            </button>

            {/* Date */}
            <span className="text-xs text-neutral-500 shrink-0">
              {new Date(project.createdAt).toLocaleDateString()}
            </span>
          </div>

          {/* 6. Stats */}
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-sm text-neutral-400">
              <Icon icon="mdi:star" className="text-amber-500/70 text-base" />
              {localStarsCount}
            </span>
            <span className="flex items-center gap-1.5 text-sm text-neutral-400">
              <Icon icon="mdi:eye-outline" className="text-base" />
              {localViewsCount}
            </span>
          </div>

          {/* 7 & 8. Action buttons */}
          <div className="flex items-center gap-3 pt-2">
            {/* Star button */}
            <button
              type="button"
              onClick={handleStarClick}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold transition-all border ${
                localIsStarred
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20'
                  : 'bg-white/5 border-white/10 text-neutral-400 hover:text-white hover:bg-white/10'
              }`}
              aria-label={localIsStarred ? 'Unstar' : 'Star'}
            >
              <Icon
                icon={localIsStarred ? 'mdi:star' : 'mdi:star-outline'}
                className="text-base"
              />
              {localIsStarred ? localStarsCount : t('marketplace.detail.star', 'Star')}
            </button>

            {/* View on GitHub button */}
            {project.githubUrl && (
              <a
                href={project.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold bg-white/5 border border-white/10 text-neutral-300 hover:text-white hover:bg-white/10 transition-all"
              >
                <Icon icon="mdi:github" className="text-base" />
                {t('marketplace.detail.viewOnGitHub')}
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
