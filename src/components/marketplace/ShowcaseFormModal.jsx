import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@iconify/react';
import {
  validateTitle,
  validateGitHubUrl,
  validateShortDescription,
} from '../../services/marketplaceService';
import ImageUploader from './ImageUploader';
import { useScrollLock } from '../../hooks/useScrollLock';

// Shared input className
const inputCls =
  'bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-brand-500/50 w-full transition-all';

// Shared label className
const labelCls = 'text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1.5 block';

// Shared error text className
const errorCls = 'text-xs text-rose-400 mt-1';

/**
 * ShowcaseFormModal — Add or Edit a showcase project.
 *
 * Props:
 *   mode        — 'add' | 'edit'
 *   initialData — optional ShowcaseProject (edit mode pre-population)
 *   onSubmit    — async (data) => void
 *   onClose     — () => void
 */
export default function ShowcaseFormModal({ mode, initialData, onSubmit, onClose }) {
  const { t } = useTranslation();

  // ── Form state ──────────────────────────────────────────────────────────
  const [title, setTitle] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [fullDescription, setFullDescription] = useState('');
  const [category, setCategory] = useState('');
  const [tags, setTags] = useState('');
  const [images, setImages] = useState([]);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Lock body scroll while modal is open
  useScrollLock(true);

  // ── Edit-mode pre-population ────────────────────────────────────────────
  useEffect(() => {
    if (!initialData) return;
    setTitle(initialData.title || '');
    setGithubUrl(initialData.githubUrl || '');
    setShortDescription(initialData.shortDescription || '');
    setFullDescription(initialData.fullDescription || '');
    setCategory(initialData.category || '');
    setTags(Array.isArray(initialData.tags) ? initialData.tags.join(', ') : '');
    setImages(Array.isArray(initialData.images) ? initialData.images : []);
  }, [initialData]);

  // ── Validation & submit ─────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();

    const newErrors = {};

    if (!validateTitle(title)) {
      newErrors.title = t('marketplace.error.emptyTitle');
    }
    if (!validateGitHubUrl(githubUrl)) {
      newErrors.githubUrl = t('marketplace.error.invalidGithubUrl');
    }
    if (!validateShortDescription(shortDescription)) {
      newErrors.shortDescription = t('marketplace.error.emptyShortDesc');
    }
    if (images.length < 1) {
      newErrors.images = t('marketplace.error.noImages');
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        title,
        githubUrl,
        shortDescription,
        fullDescription,
        category,
        tags: tags
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        images,
      });
    } catch (err) {
      setErrors({ general: err?.message || t('marketplace.error.generic') });
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────
  const modalTitle = mode === 'edit'
    ? t('marketplace.form.editTitle')
    : t('marketplace.form.addTitle');

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="bg-[#0a0a0a] border border-white/10 rounded-[32px] p-6 sm:p-8 max-w-lg w-full relative z-10 overflow-y-auto max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-white">{modalTitle}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white transition-all text-xl leading-none"
          >
            ×
          </button>
        </div>

        {/* General error */}
        {errors.general && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2">
            <Icon icon="mdi:alert-circle-outline" className="text-rose-400 text-base shrink-0" />
            <span className="text-xs text-rose-400 font-medium">{errors.general}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="flex flex-col gap-5">

            {/* 1. Project Name */}
            <div>
              <label className={labelCls}>
                {t('marketplace.form.title')}
                <span className="text-rose-400 ml-1">*</span>
              </label>
              <input
                type="text"
                className={inputCls}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={isSubmitting}
              />
              {errors.title && <p className={errorCls}>{errors.title}</p>}
            </div>

            {/* 2. GitHub URL */}
            <div>
              <label className={labelCls}>
                {t('marketplace.form.githubUrl')}
                <span className="text-rose-400 ml-1">*</span>
              </label>
              <input
                type="url"
                className={inputCls}
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/username/repo"
                disabled={isSubmitting}
              />
              {errors.githubUrl && <p className={errorCls}>{errors.githubUrl}</p>}
            </div>

            {/* 3. Short Description */}
            <div>
              <label className={labelCls}>
                {t('marketplace.form.shortDesc')}
                <span className="text-rose-400 ml-1">*</span>
              </label>
              <textarea
                rows={3}
                maxLength={160}
                className={inputCls}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                disabled={isSubmitting}
              />
              {errors.shortDescription && (
                <p className={errorCls}>{errors.shortDescription}</p>
              )}
            </div>

            {/* 4. Full Description */}
            <div>
              <label className={labelCls}>{t('marketplace.form.fullDesc')}</label>
              <textarea
                rows={5}
                className={inputCls}
                value={fullDescription}
                onChange={(e) => setFullDescription(e.target.value)}
                disabled={isSubmitting}
              />
            </div>

            {/* 5. Category */}
            <div>
              <label className={labelCls}>{t('marketplace.form.category')}</label>
              <select
                className={inputCls}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={isSubmitting}
              >
                <option value="">{t('marketplace.form.categoryPlaceholder')}</option>
                <option value="Web">Web</option>
                <option value="Mobile">Mobile</option>
                <option value="AI/ML">AI/ML</option>
                <option value="Tool">Tool</option>
                <option value="Game">Game</option>
                <option value="Other">Other</option>
              </select>
            </div>

            {/* 6. Tags */}
            <div>
              <label className={labelCls}>{t('marketplace.form.tags')}</label>
              <input
                type="text"
                className={inputCls}
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="React, TypeScript, Node.js"
                disabled={isSubmitting}
              />
            </div>

            {/* 7. Images */}
            <div>
              <label className={labelCls}>{t('marketplace.form.images')}</label>
              {errors.images && <p className={errorCls}>{errors.images}</p>}
              <div className="mt-1.5">
                <ImageUploader images={images} onChange={setImages} />
              </div>
            </div>

          </div>

          {/* Actions */}
          <div className="flex gap-3 mt-8">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white rounded-2xl text-xs font-bold transition-all uppercase tracking-widest"
            >
              {t('marketplace.form.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 py-3 bg-brand-500 hover:bg-brand-600 disabled:opacity-60 disabled:cursor-not-allowed text-white rounded-2xl text-xs font-bold transition-all uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-brand-500/20 active:scale-95"
            >
              {isSubmitting && (
                <Icon icon="mdi:loading" className="text-base animate-spin" />
              )}
              {t('marketplace.form.submit')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
