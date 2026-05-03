import React from 'react';

/**
 * LoadingSpinner — tam ekran yükləmə indikatoru
 * Google OAuth redirect zamanı qara ekran əvəzinə göstərilir.
 */
export default function LoadingSpinner() {
    return (
        <div
            className="fixed inset-0 flex items-center justify-center bg-[#050505] z-50"
            aria-label="Yüklənir..."
            role="status"
        >
            <div className="flex flex-col items-center gap-4">
                <div className="w-10 h-10 rounded-full border-4 border-neutral-700 border-t-brand-500 animate-spin" />
                <span className="text-sm text-neutral-500 select-none">Yüklənir...</span>
            </div>
        </div>
    );
}
