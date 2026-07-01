# Implementation Plan: Discover Projects Marketplace

## Overview

Add a third "Marketplace" tab to the existing `Discover.jsx` page, enabling users to showcase their finished GitHub projects in an App Store–style catalog. The implementation follows the existing Lumify architecture: React + Vite, Supabase backend, Tailwind CSS, and i18next.

Implementation order: database infrastructure → service layer (pure helpers first, then Supabase calls) → UI components → Discover.jsx integration → i18n locale keys → property-based and unit tests.

---

## Tasks

- [x] 1. Create Supabase database migration
  - [x] 1.1 Write SQL migration file for `showcase_projects` and `showcase_stars` tables
    - Create `supabase/migrations/20240101000000_marketplace.sql`
    - Define `showcase_projects` table: `id UUID PK`, `author_id UUID FK → profiles(id) ON DELETE CASCADE`, `title TEXT NOT NULL`, `short_description TEXT NOT NULL`, `full_description TEXT`, `github_url TEXT NOT NULL`, `images TEXT[] DEFAULT '{}'`, `tags TEXT[] DEFAULT '{}'`, `category TEXT`, `stars_count INTEGER DEFAULT 0`, `views_count INTEGER DEFAULT 0`, `created_at TIMESTAMPTZ DEFAULT now()`, `updated_at TIMESTAMPTZ DEFAULT now()`
    - Define `showcase_stars` table: `id UUID PK`, `project_id UUID FK → showcase_projects(id) ON DELETE CASCADE`, `user_id UUID FK → profiles(id) ON DELETE CASCADE`, `created_at TIMESTAMPTZ DEFAULT now()`, `UNIQUE(project_id, user_id)`
    - Add RLS policies: authenticated users can read all showcase_projects; authenticated users can insert/update/delete their own showcase_projects (author_id = auth.uid()); authenticated users can insert/delete their own stars (user_id = auth.uid())
    - Add `increment_showcase_views(project_id UUID)` RPC function that atomically increments `views_count`
    - Create `showcase-images` Storage bucket (public read, authenticated write)
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5_

- [x] 2. Implement `marketplaceService.js` — pure validation and filter helpers
  - [x] 2.1 Create `src/services/marketplaceService.js` with all exported pure functions
    - Export `validateGitHubUrl(url)`: returns `true` iff string starts with `"https://github.com/"`; returns `false` for any other value including non-strings
    - Export `validateTitle(title)`: returns `false` for strings composed entirely of whitespace; returns `true` for strings with at least one non-whitespace character
    - Export `validateShortDescription(desc)`: same whitespace rule as `validateTitle`
    - Export `validateImageFormat(mimeType)`: returns `true` only for `"image/png"`, `"image/jpg"`, `"image/jpeg"`, `"image/webp"`
    - Export `validateImageSize(sizeBytes)`: returns `true` iff `sizeBytes` is in `[0, 5 * 1024 * 1024]`
    - Export `addImages(currentList, newFiles)`: returns array capped at 5 items, never exceeds max
    - Export `removeImage(images, index)`: returns new array with item at `index` removed, all others preserved
    - Export `filterBySearch(projects, query)`: case-insensitive match against `title`, `shortDescription`, and `tags`; empty query returns all projects unchanged
    - Export `filterByCategory(projects, category)`: when `category === 'all'` returns all; otherwise returns only projects where `project.category === category`
    - Export `sortProjects(projects, sortBy)`: sorts descending by `createdAt` for `'newest'`, `starsCount` for `'stars'`, `viewsCount` for `'views'`; returns same-length array
    - Export `galleryNextIndex(currentIndex, length)`: returns `(currentIndex + 1) % length`
    - Export `galleryPrevIndex(currentIndex, length)`: returns `(currentIndex - 1 + length) % length`
    - Export `incrementViewCount(viewsCount)`: returns `viewsCount + 1` (pure helper for local state update)
    - Export `mapShowcaseProject(p)` mapper: converts snake_case DB row to camelCase local object with `?? 0` and `|| []` guards
    - _Requirements: 2.3, 2.4, 2.5, 2.6, 3.1, 3.2, 3.3, 3.4, 3.5, 4.3, 5.2, 5.4, 5.6, 6.4_

  - [x] 2.2 Add Supabase CRUD methods to `marketplaceService` object
    - `getAll()`: SELECT from `showcase_projects` with `profiles(id, name, avatar, grad)` join, ordered by `created_at DESC`; returns `[]` on error
    - `create(data, userId)`: upload images via `uploadImages`, then INSERT row; returns mapped project; throws on error
    - `update(id, updates)`: UPDATE row by id, return updated mapped project; throws on error
    - `delete(id)`: DELETE row (cascade removes stars and storage cleanup); throws on error
    - `incrementViews(id)`: call `increment_showcase_views` RPC; swallow errors silently
    - `uploadImages(files, userId, projectId)`: upload each File to `showcase-images/{userId}/{projectId}/{filename}`, return array of public URLs; on any failure roll back already-uploaded files
    - `star(projectId, userId)`: INSERT into `showcase_stars`; ignore duplicate (Postgres code `23505`)
    - `unstar(projectId, userId)`: DELETE from `showcase_stars` where `project_id = projectId AND user_id = userId`
    - `getUserStarredIds(userId)`: SELECT `project_id` from `showcase_stars` where `user_id = userId`; returns `[]` on error
    - _Requirements: 2.8, 7.2, 7.3, 8.3, 8.5, 9.1–9.5_

- [x] 3. Implement `ImageUploader.jsx` component
  - [x] 3.1 Create `src/components/marketplace/ImageUploader.jsx`
    - Props: `images` (File[]), `onChange(images)`, `maxImages` (default 5), `maxSizeMB` (default 5)
    - Render drag-and-drop + click-to-upload zone; show file input hidden behind zone
    - On file selection gate each file with `validateImageFormat` and `validateImageSize`; reject invalid files with inline error message showing `t('marketplace.error.invalidFormat')` or `t('marketplace.error.fileTooLarge')`
    - Use `addImages` to append valid files, capping at `maxImages`; call `onChange` with new list
    - Render preview grid: thumbnail per file (URL.createObjectURL), remove button (calls `removeImage` + `onChange`), file count indicator
    - When `images.length >= maxImages` hide the upload zone and show `t('marketplace.error.maxImages')` hint
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

- [ ] 4. Implement `ShowcaseFormModal.jsx` component
  - [ ] 4.1 Create `src/components/marketplace/ShowcaseFormModal.jsx`
    - Props: `mode` (`'add'` | `'edit'`), `initialData` (optional), `onSubmit(data)`, `onClose()`
    - Internal state: `title`, `githubUrl`, `shortDescription`, `fullDescription`, `category`, `tags` (string, comma-separated input), `images` (File[] for add; existing URLs + new Files for edit), `errors` object, `isSubmitting`
    - For `mode='edit'` pre-populate all fields from `initialData` on mount/change: title, githubUrl, shortDescription, fullDescription, category, tags (joined), images
    - On submit: run `validateTitle`, `validateGitHubUrl`, `validateShortDescription`, and `images.length >= 1`; display field-level errors without submitting if any fail
    - On successful validation call `onSubmit` with `{ title, githubUrl, shortDescription, fullDescription, category, tags: tags.split(',').map(s => s.trim()).filter(Boolean), images }`
    - Render `<ImageUploader>` for image management section
    - Use `useScrollLock` while modal is open; close on backdrop click or close button; show loading state on `isSubmitting`
    - All labels/placeholders use i18n keys under `marketplace.form.*`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.9, 3.1–3.6, 8.2_

- [ ] 5. Implement `ShowcaseCard.jsx` component
  - [x] 5.1 Create `src/components/marketplace/ShowcaseCard.jsx`
    - Props: `project`, `isStarred`, `isOwner`, `currentUser`, `onStar(projectId)`, `onEdit(project)`, `onDelete(projectId)`, `onClick(project)`, `onNavigate(route, params)`
    - Render: first image as thumbnail (with fallback placeholder), title, shortDescription (line-clamp-2), author avatar + name (button → `onNavigate('profile', { userId: project.authorId })`), star button (filled icon when `isStarred`, outline otherwise), `starsCount`, `viewsCount`, up to 3 tag badges, "GitHub" link button (opens in new tab)
    - If `isOwner`: show three-dot options menu (Edit → `onEdit(project)`, Delete → `onDelete(project.id)`); options menu toggles open/close; closes on outside click
    - Star button: if `!currentUser` show `onNavigate('login')` redirect; otherwise call `onStar(project.id)`
    - Clicking card body (not buttons) calls `onClick(project)`
    - Match visual style of existing project cards: rounded-[40px], backdrop-blur, hover:border-brand-500/30, anim-up
    - _Requirements: 4.2, 7.1, 7.4, 7.5, 7.6, 8.1_

- [ ] 6. Implement `ShowcaseDetailModal.jsx` component
  - [ ] 6.1 Create `src/components/marketplace/ShowcaseDetailModal.jsx`
    - Props: `project`, `isStarred`, `currentUser`, `onStar(projectId)`, `onClose()`, `onNavigate(route, params)`
    - On mount: call `marketplaceService.incrementViews(project.id)`; update local `viewsCount` using `incrementViewCount`
    - Internal state: `galleryIndex` (0), `localStarsCount` (initialized from `project.starsCount`), `localIsStarred`
    - Image gallery: render `project.images[galleryIndex]`; show prev/next arrows only when `images.length > 1`; `galleryNextIndex` / `galleryPrevIndex` to advance; show `{galleryIndex + 1} / {images.length}` indicator
    - Render: all images gallery, title, fullDescription (or shortDescription), tags, category, author avatar/name/link, createdAt formatted date, starsCount, viewsCount, star button, "View on GitHub" button (opens in new tab, `t('marketplace.detail.viewOnGitHub')`)
    - Close on backdrop click or close button; use `useScrollLock`
    - Star button updates `localStarsCount` and `localIsStarred` optimistically; calls `onStar`
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 7.1, 7.4, 7.6_

- [ ] 7. Checkpoint — verify components render without errors
  - Ensure all four new components import cleanly, no missing dependencies.
  - Ensure `marketplaceService.js` pure exports are importable in isolation (no Supabase side-effects at import time).
  - Ask the user if any questions arise before proceeding.

- [ ] 8. Extend `Discover.jsx` with Marketplace tab
  - [ ] 8.1 Add Marketplace state variables and data-fetching to `Discover.jsx`
    - Add state: `marketplaceProjects`, `marketplaceLoading`, `marketplaceSearch`, `marketplaceCategoryFilter` (`'all'`), `marketplaceSortBy` (`'newest'`), `showAddModal`, `editingProject`, `detailProject`, `userStarredIds` (`new Set()`)
    - In `useEffect`, when `tab === 'marketplace'` (or on mount alongside existing fetches), call `marketplaceService.getAll()` → `setMarketplaceProjects`; call `marketplaceService.getUserStarredIds(currentUser?.id)` → `setUserStarredIds(new Set(ids))`; wrap with `setMarketplaceLoading`
    - Add `filteredMarketplaceProjects` computed with `filterBySearch`, `filterByCategory`, `sortProjects` chained
    - _Requirements: 1.2, 1.3, 4.1, 4.4, 5.1–5.6_

  - [ ] 8.2 Upgrade 2-tab toggle to 3-tab toggle in `Discover.jsx`
    - Change tab toggle container to support three equal-width buttons: "People", "Projects", "Marketplace" (i18n keys `discover.people`, `discover.projects`, `marketplace.tab`)
    - Sliding indicator: position at index 0, 1, or 2 — `transform: translateX(calc(N * 100%))` where N is the active tab index; adjust `width` to `calc(33.333% - Npx)` accordingly
    - Add "Add Project to Marketplace" button (visible only when `tab === 'marketplace'`), similar to existing "Create Project" button; opens `setShowAddModal(true)`
    - Update header `<p>` description to show `t('marketplace.tabDesc')` when `tab === 'marketplace'`
    - _Requirements: 1.1, 1.2, 1.4, 1.5, 10.1, 10.4_

  - [ ] 8.3 Add Marketplace search, filter, and sort controls to `Discover.jsx`
    - When `tab === 'marketplace'`, render search input (binds to `marketplaceSearch`), category select dropdown (binds to `marketplaceCategoryFilter`), and sort select (binds to `marketplaceSortBy` with options: newest/stars/views using i18n keys)
    - Reuse visual style of existing search/filter controls
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_

  - [ ] 8.4 Add Marketplace catalog grid and modals wiring to `Discover.jsx`
    - When `tab === 'marketplace'` and `marketplaceLoading`: render `<LoadingSpinner>`
    - When `tab === 'marketplace'` and `filteredMarketplaceProjects.length === 0`: render `<EmptyState>` with `t('marketplace.empty.title')` / `t('marketplace.empty.desc')`
    - When `tab === 'marketplace'` and projects exist: render `<ShowcaseCard>` grid (2-col on md, 3-col on lg)
    - Handle `onStar`: toggle star optimistically (update `userStarredIds`, update `starsCount` in `marketplaceProjects`); call `marketplaceService.star` or `unstar`; rollback on error with `showToast`
    - Handle `onEdit(project)`: set `editingProject`; open edit modal
    - Handle `onDelete(projectId)`: set `projectToDeleteId`; reuse existing `<ConfirmModal>` pattern; on confirm call `marketplaceService.delete`, remove from state, `showToast`
    - Handle `onClick(project)`: set `detailProject`; open `<ShowcaseDetailModal>`
    - Handle `showAddModal` / edit modal submit: call `marketplaceService.create` or `marketplaceService.update`; update `marketplaceProjects` state; close modal; `showToast` success
    - Add `<ShowcaseFormModal>`, `<ShowcaseDetailModal>` to JSX (rendered when their state is set)
    - Extend `useScrollLock` call to include `!!showAddModal || !!editingProject || !!detailProject`
    - _Requirements: 1.3, 1.5, 2.1, 2.9, 4.1, 4.4, 4.5, 5.7, 6.1, 6.3, 7.2, 7.3, 7.4, 8.1–8.6, 10.1–10.4_

- [ ] 9. Add i18n locale keys for all 4 languages
  - [ ] 9.1 Add `marketplace.*` keys to `public/locales/en/translation.json`
    - Add section under key `"marketplace"` covering: `tab`, `tabDesc`, `addProject`, `form.*` (title, githubUrl, shortDesc, fullDesc, category, tags, images, submit, cancel, editTitle, addTitle), `error.*` (invalidGithubUrl, emptyTitle, emptyShortDesc, noImages, invalidFormat, fileTooLarge, maxImages, generic), `detail.*` (viewOnGitHub, stars, views, createdAt, by), `sort.*` (newest, stars, views), `filter.*` (allCategories), `empty.*` (title, desc, searchTitle, searchDesc), `card.*` (edit, delete, github), `success.*` (created, updated, deleted, starred, unstarred)
    - _Requirements: all UI-facing requirements_

  - [ ] 9.2 Add matching `marketplace.*` keys to `public/locales/az/translation.json` (Azerbaijani translations)
    - Mirror the same key structure as the English file with Azerbaijani translations
    - _Requirements: all UI-facing requirements_

  - [ ] 9.3 Add matching `marketplace.*` keys to `public/locales/ru/translation.json` (Russian translations)
    - Mirror the same key structure with Russian translations
    - _Requirements: all UI-facing requirements_

  - [ ] 9.4 Add matching `marketplace.*` keys to `public/locales/tr/translation.json` (Turkish translations)
    - Mirror the same key structure with Turkish translations
    - _Requirements: all UI-facing requirements_

- [ ] 10. Write property-based tests for all 15 correctness properties
  - [ ] 10.1 Create `src/test/marketplace.property.test.js` and implement Property 1 — GitHub URL Validation
    - `// Feature: discover-projects-marketplace, Property 1: GitHub URL Validation`
    - Import `validateGitHubUrl` from `../../src/services/marketplaceService.js`
    - `fc.assert(fc.property(fc.string(), s => validateGitHubUrl(s) === s.startsWith('https://github.com/')))`, `numRuns: 100`
    - _Requirements: 2.3, 2.4_

  - [ ]* 10.2 Implement Property 2 — Title and Short Description Whitespace Rejection
    - `// Feature: discover-projects-marketplace, Property 2: Whitespace Rejection`
    - Import `validateTitle`, `validateShortDescription`
    - All-whitespace strings (spaces/tabs/newlines) → both return `false`; strings with ≥1 non-whitespace → both return `true`
    - _Requirements: 2.5, 2.6_

  - [ ]* 10.3 Implement Property 3 — Image Format and Size Validation
    - `// Feature: discover-projects-marketplace, Property 3: Image Format & Size`
    - Import `validateImageFormat`, `validateImageSize`
    - Format: true only for the four allowed MIME types; Size: true iff `[0, 5*1024*1024]`
    - _Requirements: 3.1, 3.2_

  - [ ]* 10.4 Implement Property 4 — Image List Maximum Cap
    - `// Feature: discover-projects-marketplace, Property 4: Image List Max Cap`
    - Import `addImages`
    - `fc.array` of current list + new files; result length ≤ 5 always
    - _Requirements: 3.3, 3.4_

  - [ ]* 10.5 Implement Property 5 — Image Removal Inverse
    - `// Feature: discover-projects-marketplace, Property 5: Image Removal Inverse`
    - Import `removeImage`
    - For non-empty list length N, `removeImage(list, i)` → length N-1, item at i gone, others preserved
    - _Requirements: 3.5_

  - [ ]* 10.6 Implement Property 6 — Marketplace Card Count Invariant (empty search)
    - `// Feature: discover-projects-marketplace, Property 6: Empty Search Returns All`
    - Import `filterBySearch`
    - `filterBySearch(projects, '').length === projects.length` for any project list
    - _Requirements: 4.1, 5.2, 5.4_

  - [ ]* 10.7 Implement Property 7 — Sort Order Invariant
    - `// Feature: discover-projects-marketplace, Property 7: Sort Order Invariant`
    - Import `sortProjects`
    - For all three criteria, sorted list length unchanged and each element's key ≥ next element's key (descending)
    - _Requirements: 4.3, 5.6_

  - [ ]* 10.8 Implement Property 8 — Search Filter Correctness
    - `// Feature: discover-projects-marketplace, Property 8: Search Filter Correctness`
    - Import `filterBySearch`
    - Every returned project contains query (case-insensitive) in title, shortDescription, or tags; no non-matching project included
    - _Requirements: 5.2_

  - [ ]* 10.9 Implement Property 9 — Category Filter Correctness
    - `// Feature: discover-projects-marketplace, Property 9: Category Filter Correctness`
    - Import `filterByCategory`
    - Non-'all' category: every result has `project.category === category`; 'all': returns all unchanged
    - _Requirements: 5.4_

  - [ ]* 10.10 Implement Property 10 — View Count Increment
    - `// Feature: discover-projects-marketplace, Property 10: View Count Increment`
    - Import `incrementViewCount`
    - For any integer N, `incrementViewCount(N) === N + 1`; applying twice gives `N + 2`
    - _Requirements: 6.3_

  - [ ]* 10.11 Implement Property 11 — Image Gallery Navigation
    - `// Feature: discover-projects-marketplace, Property 11: Gallery Navigation Wrap`
    - Import `galleryNextIndex`, `galleryPrevIndex`
    - For any `i` in `[0, N-1]`: next returns `(i+1)%N`, prev returns `(i-1+N)%N`
    - _Requirements: 6.4_

  - [ ]* 10.12 Implement Property 12 — Star / Unstar Round-Trip (mock layer)
    - `// Feature: discover-projects-marketplace, Property 12: Star/Unstar Round-Trip`
    - Pure in-memory mock of `starsCount`: star increments by 1, unstar decrements by 1; star then unstar restores original value
    - _Requirements: 7.2, 7.3_

  - [ ]* 10.13 Implement Property 13 — Owner Options Visibility
    - `// Feature: discover-projects-marketplace, Property 13: Owner Options Visibility`
    - Render `<ShowcaseCard>` with `@testing-library/react`; `isOwner = (currentUserId === project.authorId)` — options menu present iff owner
    - _Requirements: 8.1_

  - [ ]* 10.14 Implement Property 14 — Edit Form Pre-Population
    - `// Feature: discover-projects-marketplace, Property 14: Edit Form Pre-Population`
    - Render `<ShowcaseFormModal mode='edit' initialData={project}>`; every editable field is pre-filled with project's current value
    - _Requirements: 8.2_

  - [ ]* 10.15 Implement Property 15 — Create / Update / Delete Round-Trip (mock Supabase)
    - `// Feature: discover-projects-marketplace, Property 15: CRUD Round-Trip`
    - Mock `supabase` client; create → get matches input; update → get reflects updates; delete → get returns null
    - _Requirements: 2.8, 8.3, 8.5_

- [ ] 11. Write unit and regression tests
  - [ ]* 11.1 Create `src/test/ShowcaseCard.test.jsx` — unit tests for ShowcaseCard
    - Star button redirects unauthenticated user (no `currentUser`)
    - Options menu (edit/delete) only visible when `isOwner=true`; hidden when `isOwner=false`
    - Confirm delete modal appears on delete click
    - _Requirements: 7.5, 8.1_

  - [ ]* 11.2 Create `src/test/ShowcaseFormModal.test.jsx` — unit tests for ShowcaseFormModal
    - All required fields present in rendered form (title, githubUrl, shortDesc, image uploader)
    - Submit blocked when no images selected
    - Submit blocked when GitHub URL is invalid (not starting with `https://github.com/`)
    - Edit mode pre-populates all fields from `initialData`
    - _Requirements: 2.2, 2.3, 2.5, 2.6, 2.7, 8.2_

  - [ ]* 11.3 Create `src/test/ShowcaseDetailModal.test.jsx` — unit tests for ShowcaseDetailModal
    - GitHub link button opens `project.githubUrl` in new tab (`target="_blank"`)
    - Close button triggers `onClose`; backdrop click triggers `onClose`
    - Gallery arrows hidden when `images.length === 1`; visible when `images.length > 1`
    - _Requirements: 6.4, 6.5, 6.6_

  - [ ]* 11.4 Create `src/test/discover.regression.test.jsx` — regression tests for existing tabs
    - "People" tab still renders user cards
    - "Projects" tab still renders project listings with apply button
    - Switching between all three tabs works without errors
    - _Requirements: 10.1, 10.2, 10.4_

- [ ] 12. Final checkpoint — run full test suite
  - Run `npm test` (vitest --run) and confirm all tests pass.
  - Verify no TypeScript/ESLint errors on modified files.
  - Ensure all three tabs render correctly and existing People/Projects functionality is unaffected.
  - Ask the user if any questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP delivery
- The `supabase/migrations/` SQL file (task 1.1) must be applied to the Supabase project manually via the Supabase dashboard SQL editor or the Supabase CLI — it is not auto-applied
- The `showcase-images` Storage bucket must be created in the Supabase dashboard and its public access policy set before image uploads will work
- Properties 10–15 (PBT tasks 10.10–10.15) involve either pure functions or `@testing-library/react` rendering; no live Supabase connection is required
- The `mapShowcaseProject` function in `marketplaceService.js` must be exported so it can be used in tests
- All new components live under `src/components/marketplace/` following existing component folder conventions
- The 3-tab toggle must not break the existing 2-tab sliding indicator animation; adjust the `translateX` calculation to use thirds instead of halves
- i18n keys in tasks 9.1–9.4 must be present in all four locale files before components are tested; missing keys will cause silent fallback to key strings in the UI

---

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2", "3.1"] },
    { "id": 3, "tasks": ["4.1", "5.1", "6.1"] },
    { "id": 4, "tasks": ["8.1", "8.2", "9.1", "9.2", "9.3", "9.4"] },
    { "id": 5, "tasks": ["8.3", "8.4"] },
    { "id": 6, "tasks": ["10.1", "10.2", "10.3", "10.4", "10.5", "10.6", "10.7", "10.8", "10.9", "10.10", "10.11", "10.12"] },
    { "id": 7, "tasks": ["10.13", "10.14", "10.15", "11.1", "11.2", "11.3", "11.4"] }
  ]
}
```
