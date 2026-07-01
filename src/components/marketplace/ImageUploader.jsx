import React, { useRef, useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@iconify/react';
import {
  validateImageFormat,
  validateImageSize,
  addImages,
  removeImage,
} from '../../services/marketplaceService';

/**
 * ImageUploader — drag-and-drop / click-to-upload image picker with preview grid.
 *
 * Props:
 *   images     — File[] | string[]   current list (File objects or existing URL strings)
 *   onChange   — (images) => void    called with the new list after add/remove
 *   maxImages  — number (default 5)  maximum number of images allowed
 *   maxSizeMB  — number (default 5)  maximum file size in MB
 */
export default function ImageUploader({
  images = [],
  onChange,
  maxImages = 5,
  maxSizeMB = 5,
}) {
  const { t } = useTranslation();
  const fileInputRef = useRef(null);
  const [error, setError] = useState('');
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const errorTimerRef = useRef(null);

  // Clear error timer on unmount
  useEffect(() => {
    return () => {
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, []);

  const showError = useCallback((msg) => {
    setError(msg);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => setError(''), 3000);
  }, []);

  const clearError = useCallback(() => {
    setError('');
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
  }, []);

  const processFiles = useCallback(
    (fileList) => {
      clearError();
      const maxSizeBytes = maxSizeMB * 1024 * 1024;
      const validFiles = [];

      for (const file of Array.from(fileList)) {
        if (!validateImageFormat(file.type)) {
          showError(t('marketplace.error.invalidFormat'));
          return;
        }
        if (!validateImageSize(file.size) || file.size > maxSizeBytes) {
          showError(t('marketplace.error.fileTooLarge'));
          return;
        }
        validFiles.push(file);
      }

      if (validFiles.length === 0) return;

      const newList = addImages(images, validFiles);
      onChange(newList);
    },
    [images, onChange, maxSizeMB, showError, clearError, t]
  );

  // --- File input change ---
  const handleInputChange = (e) => {
    if (e.target.files?.length) {
      processFiles(e.target.files);
    }
    // reset so the same file can be re-selected after removal
    e.target.value = '';
  };

  // --- Click on zone ---
  const handleZoneClick = () => {
    clearError();
    fileInputRef.current?.click();
  };

  // --- Drag events ---
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    if (e.dataTransfer?.files?.length) {
      processFiles(e.dataTransfer.files);
    }
  };

  // --- Remove ---
  const handleRemove = (index) => {
    const newList = removeImage(images, index);
    onChange(newList);
    clearError();
  };

  // --- Thumbnail src ---
  const getThumbnailSrc = (img) => {
    if (typeof img === 'string') return img;
    try {
      return URL.createObjectURL(img);
    } catch {
      return '';
    }
  };

  const isAtMax = images.length >= maxImages;

  return (
    <div className="flex flex-col gap-3">
      {/* Upload zone — hidden when at max capacity */}
      {isAtMax ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
          <Icon icon="mdi:image-multiple-outline" className="text-amber-400 text-lg shrink-0" />
          <span className="text-sm text-amber-400 font-medium">
            {t('marketplace.error.maxImages')}
          </span>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          aria-label={t('marketplace.uploader.zoneLabel')}
          onClick={handleZoneClick}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleZoneClick()}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={[
            'relative flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-8 cursor-pointer transition-all duration-200',
            isDraggingOver
              ? 'border-brand-500 bg-brand-500/10 scale-[1.01]'
              : 'border-white/15 bg-white/3 hover:border-brand-500/60 hover:bg-brand-500/5',
          ].join(' ')}
        >
          <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
            <Icon
              icon={isDraggingOver ? 'mdi:cloud-download-outline' : 'mdi:cloud-upload-outline'}
              className="text-2xl text-brand-400"
            />
          </div>

          <div className="text-center select-none">
            <p className="text-sm font-semibold text-white">
              {t('marketplace.uploader.title')}
            </p>
            <p className="text-xs text-neutral-400 mt-0.5">
              {t('marketplace.uploader.hint', { maxSizeMB, maxImages })}
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpg,image/jpeg,image/webp"
            multiple
            className="hidden"
            onChange={handleInputChange}
            aria-hidden="true"
            tabIndex={-1}
          />
        </div>
      )}

      {/* Inline error */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2">
          <Icon icon="mdi:alert-circle-outline" className="text-rose-400 text-base shrink-0" />
          <span className="text-xs text-rose-400 font-medium">{error}</span>
        </div>
      )}

      {/* Preview grid + count badge */}
      {images.length > 0 && (
        <div className="flex flex-col gap-2">
          {/* Count badge */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">
              {t('marketplace.uploader.preview')}
            </span>
            <span className="text-xs font-bold text-neutral-400 tabular-nums">
              {images.length} / {maxImages}
            </span>
          </div>

          {/* Thumbnails */}
          <div className="flex flex-wrap gap-3">
            {images.map((img, i) => {
              const src = getThumbnailSrc(img);
              return (
                <div
                  key={i}
                  className="relative group w-20 h-20 rounded-xl overflow-hidden border border-white/10 bg-white/5 shrink-0"
                >
                  {src ? (
                    <img
                      src={src}
                      alt={`preview-${i}`}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Icon icon="mdi:image-broken-variant" className="text-neutral-500 text-2xl" />
                    </div>
                  )}

                  {/* Remove overlay */}
                  <button
                    type="button"
                    aria-label={t('marketplace.uploader.remove')}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemove(i);
                    }}
                    className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity focus-visible:opacity-100"
                  >
                    <span className="w-6 h-6 rounded-full bg-rose-500 flex items-center justify-center text-white text-xs font-bold leading-none">
                      ×
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
