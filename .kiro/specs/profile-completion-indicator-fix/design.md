# Profile Completion Indicator Bugfix Design

## Overview

Profil tamamlama göstəricisi istifadəçi profil məlumatlarını (avatar, bio, field, university, skills) tamamladıqda real-time yenilənmir və səhifə refresh edildikdən sonra səhv faiz göstərir. Bu bug iki əsas problemdən qaynaqlanır: (1) Dashboard komponenti `currentUser` state-indəki dəyişiklikləri izləmir və profil yenilənəndə re-render olmur, (2) `refreshUser()` funksiyası yalnız Supabase auth metadata-nı yeniləyir, amma profil məlumatları (avatar, bio, skills və s.) `profiles` cədvəlində saxlanılır və bu məlumatlar yenilənmir.

Fix strategiyası: Dashboard-da `useEffect` dependency array-ə `currentUser` əlavə etmək və `refreshUser()` funksiyasını həm auth metadata, həm də profiles cədvəlindən məlumatları birləşdirəcək şəkildə yeniləmək.

## Glossary

- **Bug_Condition (C)**: İstifadəçi profil məlumatını (avatar, bio, field, university, skills) tamamladıqda və Dashboard səhifəsinə qayıtdıqda göstəricinin yenilənməməsi
- **Property (P)**: Profil məlumatı dəyişdikdə göstərici dərhal yenilənməli və düzgün faizi göstərməlidir
- **Preservation**: Profil tamamlama hesablama məntiqi (5 element, Math.round formulası) və feed funksionallığı dəyişməz qalmalıdır
- **profileCompletion()**: Dashboard.jsx-də profil tamamlanma faizini hesablayan funksiya (avatar, bio, field, university, skills yoxlayır)
- **getMissingItems()**: Dashboard.jsx-də tamamlanmamış elementlərin siyahısını qaytaran funksiya
- **refreshUser()**: AuthContext.jsx-də istifadəçi məlumatlarını Supabase-dən yeniləyən funksiya
- **currentUser**: AuthContext-dən gələn cari istifadəçi state-i
- **profiles cədvəli**: Supabase-də istifadəçi profil məlumatlarının (avatar, bio, skills və s.) saxlandığı cədvəl

## Bug Details

### Bug Condition

Bug iki fərqli ssenaridə özünü göstərir: (1) İstifadəçi Profile səhifəsində məlumat dəyişir və Dashboard-a qayıdır - göstərici yenilənmir, (2) İstifadəçi 2 elementi tamamlayıb və səhifəni refresh edir - sistem 80% göstərir (40% əvəzinə).

**Formal Specification:**
```
FUNCTION isBugCondition(input)
  INPUT: input of type { action: string, completedFields: number, displayedPercentage: number }
  OUTPUT: boolean
  
  RETURN (input.action === 'profile_update' AND NOT indicatorUpdatedInRealTime())
         OR (input.action === 'page_refresh' AND input.completedFields === 2 AND input.displayedPercentage === 80)
         OR (input.action === 'return_to_dashboard' AND NOT indicatorAutoRefreshed())
END FUNCTION
```

### Examples

- **Real-time yeniləmə problemi**: İstifadəçi Profile səhifəsində avatar və bio əlavə edir (0% → 40%), Dashboard-a qayıdır, amma göstərici hələ də 0% göstərir
- **Səhv faiz hesablanması**: İstifadəçi 2 elementi tamamlayıb (avatar və bio), səhifəni refresh edir, sistem 80% göstərir (düzgün 40% əvəzinə - 2/5 = 40%)
- **Auto-refresh problemi**: İstifadəçi başqa səhifədə profil məlumatını tamamlayır və Dashboard-a qayıdır, göstərici avtomatik yenilənmir
- **Edge case - 4 element tamamlanıb**: İstifadəçi 4 elementi tamamlayıb, sistem düzgün 80% göstərməlidir (4/5 = 80%)

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- `profileCompletion()` funksiyası 5 elementi yoxlamalıdır: avatar, bio, field, university, skills
- Faiz hesablama formulası `Math.round((score / total) * 100)` dəyişməz qalmalıdır
- `getMissingItems()` funksiyası tamamlanmamış elementlərin siyahısını qaytarmalıdır
- Feed funksionallığı (posts yüklənməsi, filter, tab switching) normal işləməyə davam etməlidir
- İstifadəçi heç bir profil məlumatı tamamlamayıbsa, sistem 0% göstərməlidir
- İstifadəçi profil məlumatını sildiyi zaman (məsələn, bio-nu təmizləyir) göstərici azalmalıdır

**Scope:**
Profil məlumatı ilə əlaqəsi olmayan bütün funksionallıqlar (feed, posts, tab navigation) bu fix-dən təsirlənməməlidir. Yalnız profil tamamlama göstəricisinin real-time yenilənməsi və düzgün faiz hesablanması düzəlməlidir.

## Hypothesized Root Cause

Kod analizi əsasında ən çox ehtimal olunan problemlər:

1. **Dashboard useEffect Dependency Problemi**: Dashboard.jsx-də `useEffect` yalnız `feedType` və `currentUser?.id` dəyişikliklərini izləyir, amma `currentUser` obyektinin özündəki dəyişiklikləri (avatar, bio, skills) izləmir. Bu səbəbdən profil yenilənəndə Dashboard re-render olmur.

2. **refreshUser() Məhdudiyyəti**: AuthContext.jsx-də `refreshUser()` funksiyası yalnız `supabase.auth.getUser()` çağırır və auth metadata-nı yeniləyir. Amma profil məlumatları (avatar, bio, skills və s.) `profiles` cədvəlində saxlanılır və bu məlumatlar yenilənmir. `mapUser()` funksiyası yalnız `user_metadata`-nı map edir, `profiles` cədvəlindən məlumat oxumur.

3. **Səhv Faiz Hesablanması**: Səhifə refresh edildikdən sonra 80% göstərilməsi ola bilsin ki, `currentUser` state-i düzgün yenilənmir və ya köhnə məlumatlarla hesablama aparılır. Bu, `refreshUser()` funksiyasının `profiles` cədvəlindən məlumat oxumaması ilə əlaqədar ola bilər.

4. **Profile.jsx-də saveEdit() Problemi**: Profile səhifəsində `saveEdit()` funksiyası Supabase və localStorage-ı yeniləyir, amma `setCurrentUser()` çağırır. Bu, AuthContext-də state-i yeniləyir, amma Dashboard-da bu dəyişiklik izlənmir (useEffect dependency problemi).

## Correctness Properties

Property 1: Bug Condition - Real-time Profil Göstəricisi Yenilənməsi

_For any_ profil məlumatı dəyişikliyi (avatar, bio, field, university, skills əlavə edilməsi və ya silinməsi) və Dashboard səhifəsinə qayıdış, fixed Dashboard komponenti SHALL dərhal yenilənməli və düzgün tamamlanma faizini göstərməlidir (məsələn, 2 element tamamlanıbsa 40%, 4 element tamamlanıbsa 80%).

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5**

Property 2: Preservation - Profil Hesablama Məntiqi və Feed Funksionallığı

_For any_ Dashboard səhifəsində baş verən əməliyyat (feed yüklənməsi, tab switching, post filter), fixed kod SHALL `profileCompletion()` və `getMissingItems()` funksiyalarının məntiğini dəyişməz saxlamalı (5 element yoxlanması, Math.round formulası) və feed funksionallığını qoruyub saxlamalıdır.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6**

## Fix Implementation

### Changes Required

Root cause analizimiz düzgündürsə, aşağıdakı dəyişikliklər tələb olunur:

**File**: `src/context/AuthContext.jsx`

**Function**: `refreshUser()`

**Specific Changes**:
1. **Profiles Cədvəlindən Məlumat Oxumaq**: `refreshUser()` funksiyasını genişləndirmək - həm `supabase.auth.getUser()` çağırmaq, həm də `profiles` cədvəlindən istifadəçi məlumatlarını oxumaq
   - `supabase.from('profiles').select('*').eq('id', user.id).single()` çağırışı əlavə etmək
   - Auth metadata və profiles məlumatlarını birləşdirmək: `{ ...authUser, ...profileData }`
   - `setCurrentUser()` ilə birləşdirilmiş məlumatları state-ə yazmaq

2. **mapUser() Funksiyasını Genişləndirmək**: `mapUser()` funksiyasına ikinci parametr əlavə etmək ki, profiles məlumatlarını da map edə bilsin
   - `mapUser(user, profileData)` signature-ı
   - `return { ...user, ...user.user_metadata, ...profileData }`

**File**: `src/pages/Dashboard.jsx`

**Function**: `useEffect` (posts yükləmə)

**Specific Changes**:
3. **useEffect Dependency Array Düzəltmək**: `useEffect` dependency array-ə `currentUser` obyektinin özünü əlavə etmək (yalnız `currentUser?.id` deyil)
   - Dependency: `[feedType, currentUser]` (əvvəlki `[feedType, currentUser?.id]` əvəzinə)
   - Bu, `currentUser` obyektindəki hər hansı dəyişiklik (avatar, bio, skills) baş verdikdə Dashboard-ın re-render olmasını təmin edəcək

4. **refreshUser() Çağırışını Optimallaşdırmaq**: Dashboard mount olduqda `refreshUser()` çağırılır, amma bu, hər dəfə profiles cədvəlindən məlumat oxuyacaq. Bunu optimallaşdırmaq üçün yalnız lazım olduqda çağırmaq
   - `useEffect` içində `refreshUser()` çağırışını saxlamaq (mount zamanı)
   - Profil yenilənəndə AuthContext avtomatik olaraq state-i yeniləyəcək

5. **Profile.jsx-də setCurrentUser() Çağırışını Yoxlamaq**: Profile səhifəsində `saveEdit()` funksiyası `setCurrentUser()` çağırır və bu, AuthContext state-ini yeniləyir. Dashboard-da `currentUser` dependency olduğu üçün avtomatik re-render olacaq.

### Alternative Approach (if root cause is different)

Əgər root cause fərqlidirsə (məsələn, Supabase auth metadata-da profil məlumatları saxlanılırsa):

- `refreshUser()` funksiyasında `supabase.auth.updateUser()` çağırışı ilə metadata-nı yeniləmək
- Profile.jsx-də `saveEdit()` funksiyasında həm profiles cədvəlini, həm də auth metadata-nı yeniləmək

## Testing Strategy

### Validation Approach

Testing strategiyası iki fazadan ibarətdir: əvvəlcə unfixed kodda bug-u sübut edən counterexample-lar tapmaq, sonra fix-in düzgün işlədiyini və mövcud funksionallığı qoruduğunu yoxlamaq.

### Exploratory Bug Condition Checking

**Goal**: Unfixed kodda bug-u sübut edən counterexample-lar tapmaq və root cause analizini təsdiq və ya rədd etmək. Əgər rədd etsək, yenidən hipotez qurmaq lazımdır.

**Test Plan**: Profil məlumatı dəyişikliklərini simulyasiya edən testlər yazmaq və Dashboard-ın yenilənməməsini müşahidə etmək. Bu testləri UNFIXED kodda işlətmək və xətaları müşahidə etmək.

**Test Cases**:
1. **Real-time Yeniləmə Testi**: İstifadəçi Profile səhifəsində avatar və bio əlavə edir, Dashboard-a qayıdır - göstərici yenilənməməlidir (unfixed kodda fail olacaq)
2. **Səhv Faiz Testi**: İstifadəçi 2 elementi tamamlayıb, səhifəni refresh edir - sistem 80% göstərməməlidir, 40% göstərməlidir (unfixed kodda fail olacaq)
3. **Auto-refresh Testi**: İstifadəçi başqa səhifədə profil məlumatını tamamlayır və Dashboard-a qayıdır - göstərici avtomatik yenilənməməlidir (unfixed kodda fail olacaq)
4. **Edge Case - 4 Element Testi**: İstifadəçi 4 elementi tamamlayıb - sistem 80% göstərməlidir (unfixed kodda düzgün işləyə bilər və ya fail ola bilər)

**Expected Counterexamples**:
- Dashboard komponenti profil dəyişikliklərini izləmir və re-render olmur
- `refreshUser()` funksiyası yalnız auth metadata-nı yeniləyir, profiles cədvəlindən məlumat oxumur
- Səhifə refresh edildikdən sonra səhv faiz göstərilir (80% əvəzinə 40%)

### Fix Checking

**Goal**: Bug condition-un olduğu bütün input-lar üçün fixed funksiyaların gözlənilən davranışı göstərdiyini yoxlamaq.

**Pseudocode:**
```
FOR ALL input WHERE isBugCondition(input) DO
  result := Dashboard_fixed.render(input)
  ASSERT expectedBehavior(result)
  // expectedBehavior: göstərici real-time yenilənir və düzgün faiz göstərir
END FOR
```

### Preservation Checking

**Goal**: Bug condition-un OLMADĞI bütün input-lar üçün fixed funksiyaların orijinal funksiyalarla eyni nəticə verdiyini yoxlamaq.

**Pseudocode:**
```
FOR ALL input WHERE NOT isBugCondition(input) DO
  ASSERT Dashboard_original.render(input) = Dashboard_fixed.render(input)
  // Profil məlumatı ilə əlaqəsi olmayan funksionallıqlar (feed, posts) dəyişməz qalmalıdır
END FOR
```

**Testing Approach**: Property-based testing preservation checking üçün tövsiyə olunur çünki:
- Avtomatik olaraq çoxlu test case-lər generasiya edir
- Manual unit testlərin qaçıra biləcəyi edge case-ləri tutur
- Bütün non-buggy input-lar üçün davranışın dəyişməz qaldığına güclü zəmanət verir

**Test Plan**: Əvvəlcə UNFIXED kodda feed və digər funksionallıqların davranışını müşahidə etmək, sonra bu davranışı capture edən property-based testlər yazmaq.

**Test Cases**:
1. **Feed Yüklənməsi Preservation**: UNFIXED kodda feed-in düzgün yüklənməsini müşahidə etmək, sonra fixed kodda eyni davranışı yoxlamaq
2. **Tab Switching Preservation**: UNFIXED kodda tab switching-in düzgün işləməsini müşahidə etmək, sonra fixed kodda eyni davranışı yoxlamaq
3. **Profil Hesablama Məntiqi Preservation**: UNFIXED kodda `profileCompletion()` və `getMissingItems()` funksiyalarının nəticələrini müşahidə etmək, sonra fixed kodda eyni nəticələri yoxlamaq

### Unit Tests

- Profil məlumatı dəyişikliklərini simulyasiya edən testlər (avatar, bio, skills əlavə etmək)
- Dashboard-ın real-time yenilənməsini yoxlayan testlər
- `refreshUser()` funksiyasının həm auth metadata, həm də profiles məlumatlarını yeniləməsini yoxlayan testlər
- Edge case-lər: 0 element, 2 element, 4 element, 5 element tamamlanıb
- Profil məlumatı silinməsi testləri (bio təmizləmək, skill silmək)

### Property-Based Tests

- Random profil məlumatı dəyişiklikləri generasiya etmək və göstəricinin düzgün yenilənməsini yoxlamaq
- Random feed state-ləri generasiya etmək və feed funksionallığının qorunmasını yoxlamaq
- Random istifadəçi state-ləri generasiya etmək və `profileCompletion()` hesablamasının düzgün olmasını yoxlamaq
- Profil məlumatı ilə əlaqəsi olmayan bütün input-lar üçün davranışın dəyişməz qaldığını yoxlamaq

### Integration Tests

- Tam istifadəçi flow-u: Profile səhifəsində məlumat dəyişmək → Dashboard-a qayıtmaq → göstəricinin yenilənməsini yoxlamaq
- Səhifə refresh flow-u: Profil məlumatı tamamlamaq → səhifəni refresh etmək → düzgün faizin göstərildiyini yoxlamaq
- Multi-step flow: Bir neçə profil məlumatı dəyişikliyi ardıcıl etmək və göstəricinin hər dəfə düzgün yenilənməsini yoxlamaq
- Feed və profil göstəricisinin eyni vaxtda düzgün işləməsini yoxlamaq
