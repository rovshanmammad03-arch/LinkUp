import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { isValidEmail } from '../services/verification';

export default function Register({ onNavigate, onRegisterDone }) {
    const { t } = useTranslation();
    const { register, currentUser, verifyOtp, signInWithGoogle } = useAuth();
    
    const [name, setName] = useState('');
    const [surname, setSurname] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [university, setUniversity] = useState('');
    const [field, setField] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [otp, setOtp] = useState('');

    // Əgər istifadəçi artıq daxil olubsa amma emaili təsdiqlənməyibsə, birbaşa "Email yoxla" ekranını göstər
    const [isSubmitted, setIsSubmitted] = useState(currentUser && !currentUser.email_confirmed_at);

    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        const result = await verifyOtp(email || currentUser?.email, otp);

        if (result.success) {
            if (onRegisterDone) onRegisterDone();
            onNavigate('dashboard');
        } else {
            setError(result.message);
        }
        setLoading(false);
    };

    // Şifrə gücü hesabla
    const getPasswordStrength = (pwd) => {
        if (!pwd) return null;
        if (pwd.length < 6) return { level: 'weak', label: 'Çox zəif', color: 'bg-red-500', width: '25%' };
        if (pwd.length < 8) return { level: 'fair', label: 'Zəif', color: 'bg-orange-500', width: '50%' };
        const hasUpper = /[A-Z]/.test(pwd);
        const hasNumber = /[0-9]/.test(pwd);
        const hasSpecial = /[^A-Za-z0-9]/.test(pwd);
        const score = (hasUpper ? 1 : 0) + (hasNumber ? 1 : 0) + (hasSpecial ? 1 : 0);
        if (score >= 2) return { level: 'strong', label: 'Güclü', color: 'bg-emerald-500', width: '100%' };
        return { level: 'medium', label: 'Orta', color: 'bg-yellow-500', width: '75%' };
    };

    const strength = getPasswordStrength(password);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!isValidEmail(email)) {
            setError('Düzgün e-poçt ünvanı daxil edin (məs. user@domain.com).');
            return;
        }

        if (password.length < 8) {
            setError('Şifrə minimum 8 simvol olmalıdır');
            return;
        }

        setLoading(true);

        const additionalData = {
            name: `${name} ${surname}`.trim(),
            university: university.trim() || '',
            field: field.trim() || t('auth.fields.other'),
            level: 'Başlanğıc'
        };

        const result = await register(email, password, additionalData);

        if (!result.success) {
            setError(result.message);
            setLoading(false);
            return;
        }

        setLoading(false);
        setIsSubmitted(true);
    };

    if (isSubmitted) {
        return (
            <div className="max-w-md mx-auto px-4 sm:px-6 py-8 sm:py-12 anim-up text-center">
                <div className="glass-card rounded-3xl p-8 sm:p-10 border border-white/10 shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-brand-500 to-purple-500"></div>
                    
                    <div className="w-20 h-20 rounded-2xl bg-brand-500/10 flex items-center justify-center mx-auto mb-8 ring-1 ring-brand-500/20">
                        <Icon icon="mdi:shield-check-outline" className="text-brand-400 text-4xl animate-pulse" />
                    </div>
                    
                    <h2 className="text-2xl font-bold text-white mb-4">Kodu daxil edin</h2>
                    <p className="text-neutral-400 text-sm mb-8 leading-relaxed">
                        Biz <strong>{email || currentUser?.email}</strong> ünvanına 6 rəqəmli təsdiqləmə kodu göndərdik.
                    </p>

                    <form onSubmit={handleVerifyOtp} className="space-y-4">
                        {error && (
                            <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs p-3 rounded-lg flex items-center justify-center gap-2">
                                <Icon icon="mdi:alert-circle-outline" /> {error}
                            </div>
                        )}
                        
                        <input 
                            type="text"
                            placeholder="000000"
                            maxLength={6}
                            value={otp}
                            onChange={(e) => setOtp(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-4 text-center text-2xl tracking-[1em] text-white focus:outline-none focus:border-brand-500 transition-all font-mono"
                            required
                        />

                        <button 
                            type="submit"
                            disabled={loading}
                            className="btn-primary w-full py-3 flex items-center justify-center gap-2 shadow-xl shadow-brand-500/30"
                        >
                            {loading ? <Icon icon="mdi:loading" className="animate-spin" /> : <><Icon icon="mdi:check-circle-outline" /> Təsdiqlə</>}
                        </button>
                    </form>

                    <p className="mt-8 text-xs text-neutral-500 leading-relaxed">
                        Məktub gəlməyib? Spam qovluğunu yoxlayın və ya bir neçə dəqiqə gözləyin.
                    </p>
                </div>

                <button 
                    onClick={() => setIsSubmitted(false)} 
                    className="mt-8 text-neutral-500 hover:text-neutral-300 transition-colors text-sm flex items-center justify-center gap-2 mx-auto"
                >
                    <Icon icon="mdi:arrow-left" /> Məlumatları düzəlt
                </button>
            </div>
        );
    }

    return (
        <div className="max-w-md mx-auto px-4 sm:px-6 py-8 sm:py-12 anim-up">
            <div className="text-center mb-8">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-500 to-purple-500 flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-brand-500/20">
                    <Icon icon="mdi:link-variant" className="text-white text-3xl" />
                </div>
                <h1 className="text-3xl font-bold text-white mb-2">{t('auth.joinPlatform')}</h1>
                <p className="text-neutral-400 text-sm">{t('auth.joinPlatformDesc')}</p>
            </div>

            <div className="glass-card rounded-2xl p-6 sm:p-8 border border-white/10 shadow-2xl">
                <form onSubmit={handleSubmit} className="space-y-4" autoComplete="on">
                    {error && (
                        <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs p-3 rounded-lg flex items-center gap-2">
                            <Icon icon="mdi:alert-circle-outline" /> {error}
                        </div>
                    )}

                    {/* Ad / Soyad */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                        <div>
                            <label htmlFor="reg-name" className="text-xs text-neutral-400 mb-1 block">{t('auth.name')}</label>
                            <input
                                id="reg-name"
                                type="text"
                                className="input-field"
                                placeholder={t('auth.namePlaceholder')}
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                autoComplete="given-name"
                                required
                            />
                        </div>
                        <div>
                            <label htmlFor="reg-surname" className="text-xs text-neutral-400 mb-1 block">{t('auth.surname')}</label>
                            <input
                                id="reg-surname"
                                type="text"
                                className="input-field"
                                placeholder={t('auth.surnamePlaceholder')}
                                value={surname}
                                onChange={(e) => setSurname(e.target.value)}
                                autoComplete="family-name"
                                required
                            />
                        </div>
                    </div>

                    {/* E-poçt */}
                    <div>
                        <label htmlFor="reg-email" className="text-xs text-neutral-400 mb-1 block">{t('auth.email')}</label>
                        <input
                            id="reg-email"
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

                    {/* Şifrə */}
                    <div>
                        <label htmlFor="reg-password" className="text-xs text-neutral-400 mb-1 block">{t('auth.password')}</label>
                        <div className="relative">
                            <input
                                id="reg-password"
                                type={showPassword ? 'text' : 'password'}
                                className="input-field pr-12"
                                placeholder="Minimum 8 simvol"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="new-password"
                                minLength={8}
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

                        {/* Şifrə gücü göstəricisi */}
                        {password.length > 0 && strength && (
                            <div className="mt-2 space-y-1">
                                <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                                    <div
                                        className={`h-full rounded-full transition-all duration-300 ${strength.color}`}
                                        style={{ width: strength.width }}
                                    />
                                </div>
                                <p className={`text-[10px] font-semibold ${
                                    strength.level === 'weak' ? 'text-red-400' :
                                    strength.level === 'fair' ? 'text-orange-400' :
                                    strength.level === 'medium' ? 'text-yellow-400' :
                                    'text-emerald-400'
                                }`}>
                                    {strength.label}
                                    {strength.level === 'weak' || strength.level === 'fair'
                                        ? ' — minimum 8 simvol lazımdır'
                                        : ''}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Universitet / İxtisas */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                        <div>
                            <label htmlFor="reg-university" className="text-xs text-neutral-400 mb-1 block">
                                {t('auth.university')}
                                <span className="ml-1 text-neutral-600">({t('auth.optional')})</span>
                            </label>
                            <input
                                id="reg-university"
                                type="text"
                                className="input-field"
                                placeholder={t('auth.universityPlaceholder')}
                                value={university}
                                onChange={(e) => setUniversity(e.target.value)}
                                autoComplete="organization"
                            />
                        </div>
                        <div>
                            <label htmlFor="reg-field" className="text-xs text-neutral-400 mb-1 block">{t('auth.field')}</label>
                            <input
                                id="reg-field"
                                type="text"
                                className="input-field"
                                placeholder={t('auth.fieldPlaceholder')}
                                value={field}
                                onChange={(e) => setField(e.target.value)}
                                required
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="btn-primary w-full py-3 mt-4 text-base flex items-center justify-center gap-2 shadow-xl shadow-brand-500/30 disabled:opacity-50"
                        disabled={loading}
                    >
                        {loading ? (
                            <><Icon icon="mdi:loading" className="animate-spin" /> Qeydiyyatdan keçilir...</>
                        ) : (
                            <>{t('auth.registerBtn')} <Icon icon="mdi:chevron-right" /></>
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
                        {t('auth.hasAccount')}{' '}
                        <button onClick={() => onNavigate('login')} className="text-brand-400 hover:text-brand-300 font-medium transition-colors">
                            {t('auth.signIn')}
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
