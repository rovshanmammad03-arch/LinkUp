import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Icon } from '@iconify/react';
import { useTranslation } from 'react-i18next';

export default function Login({ onNavigate }) {
    const { login, signInWithGoogle } = useAuth();
    const { t } = useTranslation();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        const res = await login(email, password);
        if (res.success) {
            onNavigate('dashboard');
        } else {
            setError(res.message);
        }
        setLoading(false);
    };

    return (
        <div className="max-w-md mx-auto px-4 sm:px-6 py-8 sm:py-12 anim-up">
            <div className="text-center mb-8">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-500 to-purple-500 flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-brand-500/20">
                    <Icon icon="mdi:link-variant" className="text-white text-3xl" />
                </div>
                <h1 className="text-3xl font-bold text-white mb-2">{t('auth.welcomeBack')}</h1>
                <p className="text-neutral-400 text-sm">{t('auth.welcomeBackDesc')}</p>
            </div>

            <div className="glass-card rounded-2xl p-6 sm:p-8 border border-white/10 shadow-2xl">
                <form onSubmit={handleSubmit} className="space-y-5" autoComplete="on">
                    {error && (
                        <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs p-3 rounded-lg flex items-center gap-2">
                            <Icon icon="mdi:alert-circle-outline" /> {error}
                        </div>
                    )}

                    {/* E-poçt — type="email" brauzer autocompleteni aktivləşdirir */}
                    <div>
                        <label htmlFor="login-email" className="text-xs text-neutral-400 mb-1.5 block">{t('auth.email')}</label>
                        <input
                            id="login-email"
                            type="email"
                            className="input-field"
                            placeholder={t('auth.emailPlaceholder')}
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            autoComplete="email"
                            inputMode="email"
                            required
                        />
                    </div>

                    {/* Şifrə — göz işarəsi */}
                    <div>
                        <label htmlFor="login-password" className="text-xs text-neutral-400 mb-1.5 block">{t('auth.password')}</label>
                        <div className="relative">
                            <input
                                id="login-password"
                                type={showPassword ? 'text' : 'password'}
                                className="input-field pr-12"
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="current-password"
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(v => !v)}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300 transition-colors p-1"
                                tabIndex={-1}
                                aria-label={showPassword ? 'Şifrəni gizlə' : 'Şifrəni göstər'}
                            >
                                <Icon icon={showPassword ? 'mdi:eye-off-outline' : 'mdi:eye-outline'} className="text-lg" />
                            </button>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => onNavigate('forgot-password')}
                        className="text-xs text-brand-400 hover:text-brand-300 transition-colors text-right w-full"
                    >
                        {t('forgotPassword.forgotLink')}
                    </button>

                    <button
                        type="submit"
                        disabled={loading}
                        className="btn-primary w-full py-3 mt-4 text-base flex items-center justify-center gap-2 shadow-xl shadow-brand-500/30 disabled:opacity-50"
                    >
                        {loading ? (
                            <><Icon icon="mdi:loading" className="animate-spin" /> Yüklənir...</>
                        ) : (
                            <>{t('auth.loginBtn')} <Icon icon="mdi:arrow-right" /></>
                        )}
                    </button>

                    <div className="relative my-8">
                        <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-white/10"></div>
                        </div>
                        <div className="relative flex justify-center text-xs uppercase">
                            <span className="bg-[#0A0A0A] px-4 text-neutral-500">{t('auth.or')}</span>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={async () => {
                            setError('');
                            const res = await signInWithGoogle();
                            if (!res.success) setError(res.message);
                        }}
                        className="w-full py-3 px-4 rounded-xl bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-all flex items-center justify-center gap-3 font-medium"
                    >
                        <Icon icon="logos:google-icon" className="text-xl" />
                        {t('auth.googleLogin')}
                    </button>
                </form>

                <div className="mt-8 pt-6 border-t border-white/5 text-center">
                    <p className="text-sm text-neutral-500">
                        {t('auth.noAccount')}{' '}
                        <button onClick={() => onNavigate('register')} className="text-brand-400 hover:text-brand-300 font-medium transition-colors">
                            {t('auth.signUp')}
                        </button>
                    </p>
                </div>
            </div>

            <button onClick={() => onNavigate('landing')} className="mt-8 text-neutral-500 hover:text-neutral-300 transition-colors text-sm flex items-center justify-center gap-2 mx-auto">
                <Icon icon="mdi:chevron-left" /> {t('auth.backHome')}
            </button>
        </div>
    );
}
