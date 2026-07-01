# Design Document: Discover Projects Marketplace

## Overview

This document describes the technical design for adding a **Marketplace** tab to the existing `Discover` page (`src/pages/Discover.jsx`) in the Lumify application. The Marketplace enables users to showcase their finished GitHub projects in an App Store–style catalog, allowing others to discover, browse, star, and explore them.

The design follows the existing Lumify architecture: React + Vite frontend, Supabase (PostgreSQL + Storage + Auth) as backend, Tailwind CSS for styling, and i18next for internationalization. All new code follows established patterns (service layer in `src/services/`, components in `src/components/`, Supabase client from `src/services/supabaseClient.js`).

**Key design principles:**
- The existing "Projects" and "People" tabs are **not modified** — only a third tab is added.
- A dedicated `marketplaceService` handles all Supabase interactions for showcase data, keeping concerns separate from the existing `projectsService`.
- All user-facing strings go through i18next keys.
- The tab selector in `Discover.jsx` is extended from a 2-tab toggle to a 3-tab toggle.

---

## Architecture

```
src/
├── pages/
│   └── Discover.jsx              ← extend: add Marketplace tab, wire state
├── services/
│   └── marketplaceService.js     ← NEW: CRUD for showcase_projects + stars
├── components/
│   └── marketplace/
│       ├── ShowcaseCard.jsx       ← NEW: project card for catalog grid
│       ├── ShowcaseFormModal.jsx  ← NEW: add/edit project form
│       ├── ShowcaseDetailModal.jsx← NEW: project details with image gallery
│       └── ImageUploader.jsx      ← NEW: image upload + preview widget
public/
└── locales/{az,en,ru,tr}/
    └── translation.json          ← add marketplace.* keys
supabase/
└── migrations/
    └── 20240101000000_marketplace.sql  ← NEW: showcase_projects + showcase_stars
```

### Data Flow

```
Discover.jsx (Marketplace tab)
  │
  ├── marketplaceService.getAll()        → showcase_projects (Supabase)
  ├── marketplaceService.create()        → showcase_projects insert
  ├── marketplaceService.update()        → showcase_projects update
  ├── marketplaceService.delete()        → showcase_projects delete (cascade stars)
  ├── marketplaceService.incrementViews()→ showcase_projects views_count RPC
  ├── marketplaceService.star()          → showcase_stars insert
  ├── marketplaceService.unstar()        → showcase_stars delete
  └── marketplaceService.getUserStars()  → showcase_stars select by user
```

### Supabase Storage

Images are stored in a Supabase Storage bucket named `showcase-images`. Each file is uploaded to the path `{userId}/{projectId}/{filename}` and the resulting public URL is stored in the `images` array column.

---

## Components and Interfaces

### 1. `Discover.jsx` — Extended

**New state variables added:**
```js
const [marketplaceProjects, setMarketplaceProjects] = useState([]);
const [marketplaceLoading, setMarketplaceLoading] = useState(false);
const [marketplaceSearch, setMarketplaceSearch] = useState('');
const [marketplaceCategoryFilter, setMarketplaceCategoryFilter] = useState('all');
const [marketplaceSortBy, setMarketplaceSortBy] = useState('newest');
const [showAddModal, setShowAddModal] = useState(false);
const [editingProject, setEditingProject] = useState(null);
const [detailProject, setDetailProject] = useState(null);
const [userStarredIds, setUserStarredIds] = useState(new Set());
```

**Tab change:** The current 2-button toggle becomes a 3-button toggle supporting `'people'`, `'projects'`, and `'marketplace'`. The sliding indicator moves to the active tab's position (0, 1, or 2).

**`filteredMarketplaceProjects` computed value:** Applies search (name + short_description + tags), category filter, and sort in sequence before rendering.

### 2. `marketplaceService.js` — New Service

```js
export const marketplaceService = {
  // Fetch all showcase projects with author profile joined
  async getAll(): Promise<ShowcaseProject[]>

  // Create a new showcase project (uploads images first)
  async create(data: ShowcaseProjectInput, userId: string): Promise<ShowcaseProject>

  // Update showcase project fields
  async update(id: string, updates: Partial<ShowcaseProjectInput>): Promise<ShowcaseProject>

  // Delete showcase project and its storage images
  async delete(id: string): Promise<void>

  // Increment view count atomically (Supabase RPC or manual fetch+update)
  async incrementViews(id: string): Promise<void>

  // Upload images to Supabase Storage, return URLs
  async uploadImages(files: File[], userId: string, projectId: string): Promise<string[]>

  // Star a project (insert into showcase_stars)
  async star(projectId: string, userId: string): Promise<void>

  // Unstar a project
  async unstar(projectId: string, userId: string): Promise<void>

  // Get all project IDs starred by a user
  async getUserStarredIds(userId: string): Promise<string[]>

  // Validate GitHub URL
  validateGitHubUrl(url: string): boolean

  // Validate image file (format + size)
  validateImage(file: File): { valid: boolean; error?: string }
}
```

**Validation helpers (pure functions, exported separately for testing):**
```js
export function validateGitHubUrl(url: string): boolean
export function validateTitle(title: string): boolean
export function validateShortDescription(desc: string): boolean
export function validateImageFormat(mimeType: string): boolean
export function validateImageSize(sizeBytes: number): boolean
export function filterBySearch(projects: ShowcaseProject[], query: string): ShowcaseProject[]
export function filterByCategory(projects: ShowcaseProject[], category: string): ShowcaseProject[]
export function sortProjects(projects: ShowcaseProject[], sortBy: 'newest' | 'stars' | 'views'): ShowcaseProject[]
export function removeImage(images: File[], index: number): File[]
export function galleryNextIndex(currentIndex: number, length: number): number
export function galleryPrevIndex(currentIndex: number, length: number): number
```

These pure functions contain all the core logic and are the primary targets for property-based tests.

### 3. `ShowcaseCard.jsx`

**Props:**
```ts
interface ShowcaseCardProps {
  project: ShowcaseProject;
  isStarred: boolean;
  isOwner: boolean;
  currentUser: User | null;
  onStar: (projectId: string) => void;
  onEdit: (project: ShowcaseProject) => void;
  onDelete: (projectId: string) => void;
  onClick: (project: ShowcaseProject) => void;
  onNavigate: (route: string, params?: object) => void;
}
```

**Rendered elements:** project thumbnail (first image), title, short description, owner avatar + name (clickable → profile), star button (filled/outline based on `isStarred`), star count, view count, up to 3 tag badges, GitHub link button, and (if `isOwner`) an options menu with Edit and Delete.

### 4. `ShowcaseFormModal.jsx`

**Props:**
```ts
interface ShowcaseFormModalProps {
  mode: 'add' | 'edit';
  initialData?: ShowcaseProject;   // populated for edit mode
  onSubmit: (data: ShowcaseProjectInput) => Promise<void>;
  onClose: () => void;
}
```

**Internal state:** title, github_url, short_description, full_description, category, tags (comma-split), images (File[] for new, string URLs for existing).

**Validation on submit:** Runs `validateTitle`, `validateGitHubUrl`, `validateShortDescription`, checks images.length >= 1.

### 5. `ShowcaseDetailModal.jsx`

**Props:**
```ts
interface ShowcaseDetailModalProps {
  project: ShowcaseProject;
  isStarred: boolean;
  currentUser: User | null;
  onStar: (projectId: string) => void;
  onClose: () => void;
  onNavigate: (route: string, params?: object) => void;
}
```

**Image gallery:** Internal `galleryIndex` state, navigation via `galleryNextIndex` / `galleryPrevIndex` pure functions. Previous/next arrow buttons shown only when `images.length > 1`.

**On mount:** Calls `marketplaceService.incrementViews(project.id)` and updates the local star count.

### 6. `ImageUploader.jsx`

**Props:**
```ts
interface ImageUploaderProps {
  images: File[];                    // current list of selected files
  onChange: (images: File[]) => void;
  maxImages?: number;                // default 5
  maxSizeMB?: number;                // default 5
}
```

Renders a drag-and-drop / click-to-upload zone and a preview grid. Uses `validateImageFormat` and `validateImageSize` to gate each file before adding it to the list.

---

## Data Models

### `ShowcaseProject` (local model)

```ts
interface ShowcaseProject {
  id: string;                  // UUID
  authorId: string;            // FK → profiles.id
  title: string;
  shortDescription: string;
  fullDescription: string;
  githubUrl: string;
  images: string[];            // array of public Supabase Storage URLs
  tags: string[];
  category: string;
  starsCount: number;
  viewsCount: number;
  createdAt: string;           // ISO 8601
  updatedAt: string;
  author?: {                   // joined from profiles
    id: string;
    name: string;
    avatar: string | null;
    grad: string;
  };
}
```

### `ShowcaseProjectInput` (form / create / update)

```ts
interface ShowcaseProjectInput {
  title: string;
  shortDescription: string;
  fullDescription?: string;
  githubUrl: string;
  images: File[] | string[];   // File[] on create, mix on edit
  tags?: string[];
  category?: string;
}
```

### Supabase Table: `showcase_projects`

```sql
CREATE TABLE showcase_projects (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id        UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title            TEXT NOT NULL,
  short_description TEXT NOT NULL,
  full_description  TEXT,
  github_url        TEXT NOT NULL,
  images            TEXT[] NOT NULL DEFAULT '{}',
  tags              TEXT[] NOT NULL DEFAULT '{}',
  category          TEXT,
  stars_count       INTEGER NOT NULL DEFAULT 0,
  views_count       INTEGER NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### Supabase Table: `showcase_stars`

```sql
CREATE TABLE showcase_stars (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID NOT NULL REFERENCES showcase_projects(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, user_id)
);
```

### Supabase Storage Bucket

- Bucket name: `showcase-images`
- Access: public read, authenticated write
- Path convention: `{userId}/{tempProjectId}/{originalFilename}`

### `mapShowcaseProject` — DB to local

```js
const mapShowcaseProject = (p) => ({
  id: p.id,
  authorId: p.author_id,
  title: p.title,
  shortDescription: p.short_description,
  fullDescription: p.full_description || '',
  githubUrl: p.github_url,
  images: Array.isArray(p.images) ? p.images : [],
  tags: Array.isArray(p.tags) ? p.tags : [],
  category: p.category || '',
  starsCount: p.stars_count ?? 0,
  viewsCount: p.views_count ?? 0,
  createdAt: p.created_at,
  updatedAt: p.updated_at,
  author: p.profiles ? {
    id: p.profiles.id,
    name: p.profiles.name,
    avatar: p.profiles.avatar || null,
    grad: p.profiles.grad || 'from-brand-500 to-purple-500',
  } : undefined,
});
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The project already uses **fast-check** (v4) for property-based testing and **vitest** as the test runner. All properties below are implemented as `fc.assert(fc.property(...))` tests with `numRuns: 100`.

---

### Property 1: GitHub URL Validation

*For any* string `s`, `validateGitHubUrl(s)` returns `true` if and only if `s` starts with the prefix `"https://github.com/"`. For any string that does not start with this prefix — including strings with other schemes, bare domain names, or substrings of the prefix — the function returns `false`.

**Validates: Requirements 2.3, 2.4**

---

### Property 2: Title and Short Description Whitespace Rejection

*For any* string composed entirely of whitespace characters (spaces, tabs, newlines), both `validateTitle(s)` and `validateShortDescription(s)` return `false`. For any string containing at least one non-whitespace character, both return `true`.

**Validates: Requirements 2.5, 2.6**

---

### Property 3: Image Format and Size Validation

*For any* MIME type string, `validateImageFormat(type)` returns `true` if and only if the type is exactly one of `"image/png"`, `"image/jpg"`, `"image/jpeg"`, or `"image/webp"`. *For any* integer size in bytes, `validateImageSize(size)` returns `true` if and only if `size` is in the range `[0, 5 * 1024 * 1024]` (inclusive), and `false` for any size outside this range.

**Validates: Requirements 3.1, 3.2**

---

### Property 4: Image List Maximum Cap

*For any* list of image files of length N and any sequence of image addition operations, the resulting image list never exceeds 5 items. Specifically, `addImages(currentList, newFiles)` returns a list of length `Math.min(currentList.length + newFiles.length, 5)` and the result never contains more than 5 items.

**Validates: Requirements 3.3, 3.4**

---

### Property 5: Image Removal Inverse

*For any* non-empty list of images of length N and any valid index `i` in `[0, N-1]`, `removeImage(images, i)` returns a list of length `N-1` that does not contain the item originally at index `i`, and all other items are preserved.

**Validates: Requirements 3.5**

---

### Property 6: Marketplace Card Count Invariant

*For any* list of N Showcase_Projects, the `filterBySearch` and `filterByCategory` functions combined with rendering should produce a displayed card count equal to the number of projects that satisfy all active filter conditions. Specifically, `filterBySearch(projects, '').length === projects.length` (empty query returns all projects).

**Validates: Requirements 4.1, 5.2, 5.4**

---

### Property 7: Sort Order Invariant

*For any* list of Showcase_Projects and any sort criterion (`'newest'` | `'stars'` | `'views'`), `sortProjects(list, criterion)` returns a list where each element's corresponding key (`createdAt`, `starsCount`, or `viewsCount`) is greater than or equal to the next element's key. The sorted list has the same length as the input.

**Validates: Requirements 4.3, 5.6**

---

### Property 8: Search Filter Correctness

*For any* non-empty search query `q` and any list of Showcase_Projects, every project returned by `filterBySearch(projects, q)` contains `q` (case-insensitive) in at least one of: `title`, `shortDescription`, or `tags`. No project that lacks `q` in all three fields appears in the result.

**Validates: Requirements 5.2**

---

### Property 9: Category Filter Correctness

*For any* category value `c` (not `'all'`) and any list of Showcase_Projects, every project returned by `filterByCategory(projects, c)` has `project.category === c`. No project with a different category appears in the result. When `c === 'all'`, all projects are returned unchanged.

**Validates: Requirements 5.4**

---

### Property 10: View Count Increment

*For any* Showcase_Project with `viewsCount = N`, after `incrementViews` is called, the project's `viewsCount` becomes exactly `N + 1`. Calling `incrementViews` a second time yields `N + 2`. The increment is strictly additive and does not affect any other field.

**Validates: Requirements 6.3**

---

### Property 11: Image Gallery Navigation

*For any* image gallery of length `N > 0` and any current index `i` in `[0, N-1]`, `galleryNextIndex(i, N)` returns `(i + 1) % N` and `galleryPrevIndex(i, N)` returns `(i - 1 + N) % N`. Navigation wraps around correctly at both ends.

**Validates: Requirements 6.4**

---

### Property 12: Star / Unstar Round-Trip

*For any* `userId` and `projectId`, starring a project followed immediately by unstarring it restores the `starsCount` to its original value. Formally: if `starsCount` was `N` before starring, after star + unstar it is `N` again. The star record must not exist in `showcase_stars` after unstarring.

**Validates: Requirements 7.2, 7.3**

---

### Property 13: Owner Options Visibility

*For any* Showcase_Project and any `currentUserId`, the rendered `ShowcaseCard` displays the edit/delete options menu if and only if `currentUserId === project.authorId`. If `currentUserId !== project.authorId`, the options menu must not be rendered.

**Validates: Requirements 8.1**

---

### Property 14: Edit Form Pre-Population

*For any* Showcase_Project, opening the edit form (`mode='edit'`, `initialData=project`) should result in every editable field being pre-filled with the project's current value: `title`, `githubUrl`, `shortDescription`, `fullDescription`, `category`, `tags`, and `images`. No field should be blank when the project has a value for it.

**Validates: Requirements 8.2**

---

### Property 15: Create / Update / Delete Round-Trip

*For any* valid `ShowcaseProjectInput` payload `p`: after calling `createShowcaseProject(p)` to get `id`, `getShowcaseProject(id)` returns an object whose fields match `p`. After calling `updateShowcaseProject(id, updates)`, `getShowcaseProject(id)` reflects the updates. After calling `deleteShowcaseProject(id)`, `getShowcaseProject(id)` returns `null`.

**Validates: Requirements 2.8, 8.3, 8.5**

---

**Property Reflection:**

After reviewing the 15 properties:
- Properties 6 (card count) and 8 (search filter) partially overlap: Property 8 is the precise formulation of filtering correctness; Property 6 covers the additional invariant that empty query returns all projects. Both are retained as they test distinct aspects.
- Properties 7 (sort) and 4.3 (default sort): consolidated into Property 7 which covers all sort criteria.
- Properties 12 (star/unstar) subsumes checking both 7.2 and 7.3 together as a round-trip, which is stronger than testing them separately.
- Properties 14 (edit form) and 15 (CRUD round-trip) are distinct: 14 tests the *UI pre-population* logic, 15 tests the *service-layer* data integrity.

No further consolidation is needed. Each property tests a unique, non-redundant invariant.

---

## Error Handling

### GitHub URL Validation

The `validateGitHubUrl` function checks the prefix `https://github.com/` synchronously on the client. If invalid, a descriptive error message (i18n key `marketplace.error.invalidGithubUrl`) is displayed inline below the input field. Form submission is blocked.

### Image Upload Failures

If `supabase.storage.from('showcase-images').upload(...)` returns an error, `marketplaceService.uploadImages` throws with a user-readable message. `ShowcaseFormModal` catches this in a try/catch block and shows a toast notification. Already-uploaded images for the same submission are rolled back by deleting them from Storage.

### Supabase RLS Errors

All `marketplaceService` methods wrap Supabase calls in try/catch. On error:
- Read operations (`getAll`, `getUserStarredIds`) return `[]` and log to console.
- Write operations (`create`, `update`, `delete`, `star`, `unstar`, `incrementViews`) throw so the caller can display a toast.

`Discover.jsx` wraps all service write calls in try/catch, calling `showToast(t('marketplace.error.generic'), 'error')` on failure.

### Star Race Conditions

The `UNIQUE (project_id, user_id)` constraint on `showcase_stars` prevents double-starring at the database level. If the insert returns a unique-violation error (Postgres code `23505`), the service silently ignores it (idempotent star).

### View Count Concurrency

`incrementViews` uses a Supabase RPC call that performs an atomic `UPDATE showcase_projects SET views_count = views_count + 1`. This avoids race conditions from a read-then-write pattern.

### Empty / Null Defense

`mapShowcaseProject` uses `?? 0` for numeric fields and `|| []` for arrays to prevent null propagation through the UI. Components guard against missing `author` join data by displaying a placeholder avatar/name.

---

## Testing Strategy

### Unit Tests (example-based)

Implemented with **vitest** + **@testing-library/react**.

| Test | File |
|------|------|
| Marketplace tab renders alongside existing tabs | `discover.test.jsx` |
| Clicking Marketplace tab activates marketplace view | `discover.test.jsx` |
| Add Project button visible in Marketplace tab | `discover.test.jsx` |
| ShowcaseFormModal: all required fields present | `ShowcaseFormModal.test.jsx` |
| ShowcaseFormModal: submit blocked with no images | `ShowcaseFormModal.test.jsx` |
| ShowcaseFormModal: success toast on valid submit | `ShowcaseFormModal.test.jsx` |
| ShowcaseDetailModal: GitHub link opens new tab | `ShowcaseDetailModal.test.jsx` |
| ShowcaseDetailModal: close button hides modal | `ShowcaseDetailModal.test.jsx` |
| ShowcaseCard: clicking star redirects unauthenticated user | `ShowcaseCard.test.jsx` |
| Confirm delete modal appears on delete click | `ShowcaseCard.test.jsx` |
| Empty state shown when project list is empty | `marketplace.test.jsx` |
| Loading indicator shown while fetching | `marketplace.test.jsx` |
| Projects tab and People tab still function | `discover.regression.test.jsx` |

### Property-Based Tests (PBT)

Implemented with **fast-check** (already installed as devDependency) + **vitest**.

Each property test targets a pure exported function from `marketplaceService.js` — no Supabase calls are made, making them fast and deterministic.

**File:** `src/test/marketplace.property.test.js`

All property tests are configured with `numRuns: 100`. Each test is tagged with:
```js
// Feature: discover-projects-marketplace, Property N: <property_text>
```

| Property | Function Under Test | `numRuns` |
|----------|--------------------|-|
| P1: GitHub URL validation | `validateGitHubUrl` | 100 |
| P2: Title/desc whitespace rejection | `validateTitle`, `validateShortDescription` | 100 |
| P3: Image format & size validation | `validateImageFormat`, `validateImageSize` | 100 |
| P4: Image list max cap | `addImages` (pure list logic) | 100 |
| P5: Image removal inverse | `removeImage` | 100 |
| P6: Empty search returns all | `filterBySearch` | 100 |
| P7: Sort order invariant | `sortProjects` | 100 |
| P8: Search filter correctness | `filterBySearch` | 100 |
| P9: Category filter correctness | `filterByCategory` | 100 |
| P10: View count increment | `incrementViewCount` (pure counter) | 100 |
| P11: Gallery navigation wrap | `galleryNextIndex`, `galleryPrevIndex` | 100 |
| P12: Star/unstar round-trip | `starService` mock layer | 100 |
| P13: Owner options visibility | `ShowcaseCard` render logic | 100 |
| P14: Edit form pre-population | `ShowcaseFormModal` (edit mode) | 100 |
| P15: CRUD round-trip | `marketplaceService` (mock Supabase) | 100 |

### Integration Tests

- Supabase table structure verified via a SQL migration review (smoke test).
- Cascade deletion of `showcase_stars` when a `showcase_project` is deleted: verified with 1–2 integration test examples using a test Supabase project.
- Supabase Storage upload/download verified with 1 integration example.

### Test File Location

```
src/test/
├── marketplace.property.test.js    ← PBT for all 15 properties
├── ShowcaseCard.test.jsx            ← unit tests for card component
├── ShowcaseFormModal.test.jsx       ← unit tests for form
├── ShowcaseDetailModal.test.jsx     ← unit tests for detail modal
└── discover.regression.test.jsx    ← regression: existing tabs unaffected
```
