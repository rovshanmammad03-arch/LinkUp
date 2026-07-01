// marketplaceService.js
// Pure helper functions are exported individually for testing (task 2.1).
// Supabase calls and the full marketplaceService object are added in task 2.2.

import { supabase } from './supabaseClient';

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------

/**
 * Returns true iff url is a string starting with "https://github.com/".
 */
export function validateGitHubUrl(url) {
  if (typeof url !== 'string') return false;
  return url.startsWith('https://github.com/');
}

/**
 * Returns true iff title contains at least one non-whitespace character.
 */
export function validateTitle(title) {
  if (typeof title !== 'string') return false;
  return title.trim().length > 0;
}

/**
 * Returns true iff desc contains at least one non-whitespace character.
 */
export function validateShortDescription(desc) {
  if (typeof desc !== 'string') return false;
  return desc.trim().length > 0;
}

/**
 * Returns true only for the four allowed image MIME types.
 */
export function validateImageFormat(mimeType) {
  return (
    mimeType === 'image/png' ||
    mimeType === 'image/jpg' ||
    mimeType === 'image/jpeg' ||
    mimeType === 'image/webp'
  );
}

/**
 * Returns true iff sizeBytes is in [0, 5 MiB] (inclusive).
 */
export function validateImageSize(sizeBytes) {
  return typeof sizeBytes === 'number' && sizeBytes >= 0 && sizeBytes <= 5 * 1024 * 1024;
}

// ---------------------------------------------------------------------------
// Image list helpers
// ---------------------------------------------------------------------------

/**
 * Returns a new array of currentList + newFiles, capped at 5 items total.
 * Never mutates the inputs. Returns currentList unchanged if already at 5.
 */
export function addImages(currentList, newFiles) {
  if (currentList.length >= 5) return currentList;
  const remaining = 5 - currentList.length;
  const toAdd = newFiles.slice(0, remaining);
  return [...currentList, ...toAdd];
}

/**
 * Returns a new array with the item at index removed.
 * All other items are preserved in order. Does not mutate the input.
 */
export function removeImage(images, index) {
  return images.filter((_, i) => i !== index);
}

// ---------------------------------------------------------------------------
// Filter / sort helpers
// ---------------------------------------------------------------------------

/**
 * If query is empty/falsy, returns all projects unchanged.
 * Otherwise returns projects where title, shortDescription, or any tag
 * contains the query (case-insensitive).
 */
export function filterBySearch(projects, query) {
  if (!query) return projects;
  const q = query.toLowerCase();
  return projects.filter((project) => {
    if (project.title && project.title.toLowerCase().includes(q)) return true;
    if (project.shortDescription && project.shortDescription.toLowerCase().includes(q)) return true;
    if (Array.isArray(project.tags)) {
      return project.tags.some((tag) => typeof tag === 'string' && tag.toLowerCase().includes(q));
    }
    return false;
  });
}

/**
 * If category is 'all' or falsy, returns all projects.
 * Otherwise returns only projects where project.category === category.
 */
export function filterByCategory(projects, category) {
  if (!category || category === 'all') return projects;
  return projects.filter((project) => project.category === category);
}

/**
 * Returns a new array sorted descending by the given criterion.
 * - 'newest' → createdAt (ISO string comparison)
 * - 'stars'  → starsCount
 * - 'views'  → viewsCount
 * Does not mutate the input array.
 */
export function sortProjects(projects, sortBy) {
  const copy = [...projects];
  if (sortBy === 'stars') {
    copy.sort((a, b) => (b.starsCount ?? 0) - (a.starsCount ?? 0));
  } else if (sortBy === 'views') {
    copy.sort((a, b) => (b.viewsCount ?? 0) - (a.viewsCount ?? 0));
  } else {
    // default: 'newest' — ISO string lexicographic comparison works for UTC timestamps
    copy.sort((a, b) => {
      if (a.createdAt < b.createdAt) return 1;
      if (a.createdAt > b.createdAt) return -1;
      return 0;
    });
  }
  return copy;
}

// ---------------------------------------------------------------------------
// Gallery navigation helpers
// ---------------------------------------------------------------------------

/** Returns the next gallery index, wrapping around at the end. */
export function galleryNextIndex(currentIndex, length) {
  return (currentIndex + 1) % length;
}

/** Returns the previous gallery index, wrapping around at the start. */
export function galleryPrevIndex(currentIndex, length) {
  return (currentIndex - 1 + length) % length;
}

// ---------------------------------------------------------------------------
// View count helper
// ---------------------------------------------------------------------------

/** Returns viewsCount + 1 (pure; actual DB update is in task 2.2). */
export function incrementViewCount(viewsCount) {
  return viewsCount + 1;
}

// ---------------------------------------------------------------------------
// DB → local model mapper
// ---------------------------------------------------------------------------

/**
 * Converts a Supabase DB row (snake_case) to a camelCase local ShowcaseProject object.
 */
export function mapShowcaseProject(p) {
  return {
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
    author: p.profiles
      ? {
          id: p.profiles.id,
          name: p.profiles.name,
          avatar: p.profiles.avatar || null,
          grad: p.profiles.grad || 'from-brand-500 to-purple-500',
        }
      : undefined,
  };
}

// ---------------------------------------------------------------------------
// Service object — Supabase CRUD methods (task 2.2)
// ---------------------------------------------------------------------------

export const marketplaceService = {

  /**
   * Fetch all showcase projects with author profile joined, ordered newest first.
   * Returns [] on error.
   */
  async getAll() {
    try {
      const { data, error } = await supabase
        .from('showcase_projects')
        .select('*, profiles(id, name, avatar, grad)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data.map(mapShowcaseProject);
    } catch (err) {
      console.error('marketplaceService.getAll error:', err);
      return [];
    }
  },

  /**
   * Create a new showcase project.
   * Uploads images first, then inserts a row.
   * Throws on error.
   */
  async create(data, userId) {
    const tempId = crypto.randomUUID();
    const imageUrls = await this.uploadImages(data.images ?? [], userId, tempId);

    const insertPayload = {
      author_id: userId,
      title: data.title,
      short_description: data.shortDescription,
      full_description: data.fullDescription ?? '',
      github_url: data.githubUrl,
      images: imageUrls,
      tags: data.tags ?? [],
      category: data.category ?? '',
    };

    const { data: row, error } = await supabase
      .from('showcase_projects')
      .insert([insertPayload])
      .select('*, profiles(id, name, avatar, grad)')
      .single();

    if (error) throw error;
    return mapShowcaseProject(row);
  },

  /**
   * Update fields on an existing showcase project.
   * If updates.images contains File objects, uploads them and replaces those
   * entries with public URLs; string URLs are left as-is.
   * Throws on error.
   */
  async update(id, updates) {
    // Resolve images: upload any File objects, keep existing string URLs
    if (updates.images !== undefined) {
      const fileObjects = updates.images.filter((img) => img instanceof File);
      const stringUrls = updates.images.filter((img) => typeof img === 'string');

      let uploadedUrls = [];
      if (fileObjects.length > 0) {
        // Fetch authorId to build the storage path
        const { data: existing } = await supabase
          .from('showcase_projects')
          .select('author_id')
          .eq('id', id)
          .single();
        const userId = existing?.author_id ?? 'unknown';
        uploadedUrls = await this.uploadImages(fileObjects, userId, id);
      }

      updates = { ...updates, images: [...stringUrls, ...uploadedUrls] };
    }

    const dbUpdates = {};
    if (updates.title !== undefined) dbUpdates.title = updates.title;
    if (updates.shortDescription !== undefined) dbUpdates.short_description = updates.shortDescription;
    if (updates.fullDescription !== undefined) dbUpdates.full_description = updates.fullDescription;
    if (updates.githubUrl !== undefined) dbUpdates.github_url = updates.githubUrl;
    if (updates.images !== undefined) dbUpdates.images = updates.images;
    if (updates.tags !== undefined) dbUpdates.tags = updates.tags;
    if (updates.category !== undefined) dbUpdates.category = updates.category;

    const { data: row, error } = await supabase
      .from('showcase_projects')
      .update(dbUpdates)
      .eq('id', id)
      .select('*, profiles(id, name, avatar, grad)')
      .single();

    if (error) throw error;
    return mapShowcaseProject(row);
  },

  /**
   * Delete a showcase project by id.
   * Throws on error.
   */
  async delete(id) {
    const { error } = await supabase
      .from('showcase_projects')
      .delete()
      .eq('id', id);
    if (error) throw error;
  },

  /**
   * Atomically increment the view count via Supabase RPC.
   * Swallows errors silently — never throws.
   */
  async incrementViews(id) {
    try {
      await supabase.rpc('increment_showcase_views', { p_project_id: id });
    } catch {
      // Intentionally swallowed — view count failures should not surface to the user
    }
  },

  /**
   * Upload an array of File objects to the showcase-images bucket.
   * Returns an array of public URLs in the same order.
   * On any upload failure, rolls back already-uploaded files then throws.
   */
  async uploadImages(files, userId, projectId) {
    const uploadedPaths = [];
    const publicUrls = [];

    for (const file of files) {
      const path = `${userId}/${projectId}/${file.name}`;
      const { error } = await supabase.storage
        .from('showcase-images')
        .upload(path, file, { upsert: true });

      if (error) {
        // Rollback: remove every file that was already uploaded
        if (uploadedPaths.length > 0) {
          await supabase.storage.from('showcase-images').remove(uploadedPaths);
        }
        throw error;
      }

      uploadedPaths.push(path);

      const { data: urlData } = supabase.storage
        .from('showcase-images')
        .getPublicUrl(path);
      publicUrls.push(urlData.publicUrl);
    }

    return publicUrls;
  },

  /**
   * Star a project: insert into showcase_stars and increment stars_count.
   * Unique-violation errors (double-star) are silently ignored.
   * Throws on other errors.
   */
  async star(projectId, userId) {
    const { error: insertError } = await supabase
      .from('showcase_stars')
      .insert([{ project_id: projectId, user_id: userId }]);

    if (insertError) {
      // 23505 = unique_violation — user already starred this project
      if (insertError.code === '23505') return;
      throw insertError;
    }

    // Update stars_count: fetch current value then increment
    const { data: project, error: fetchError } = await supabase
      .from('showcase_projects')
      .select('stars_count')
      .eq('id', projectId)
      .single();

    if (fetchError) throw fetchError;

    const { error: updateError } = await supabase
      .from('showcase_projects')
      .update({ stars_count: (project.stars_count ?? 0) + 1 })
      .eq('id', projectId);

    if (updateError) throw updateError;
  },

  /**
   * Unstar a project: delete from showcase_stars and decrement stars_count (min 0).
   * Throws on error.
   */
  async unstar(projectId, userId) {
    const { error: deleteError } = await supabase
      .from('showcase_stars')
      .delete()
      .eq('project_id', projectId)
      .eq('user_id', userId);

    if (deleteError) throw deleteError;

    // Update stars_count: fetch current value then decrement (floor at 0)
    const { data: project, error: fetchError } = await supabase
      .from('showcase_projects')
      .select('stars_count')
      .eq('id', projectId)
      .single();

    if (fetchError) throw fetchError;

    const newCount = Math.max(0, (project.stars_count ?? 0) - 1);
    const { error: updateError } = await supabase
      .from('showcase_projects')
      .update({ stars_count: newCount })
      .eq('id', projectId);

    if (updateError) throw updateError;
  },

  /**
   * Get all project IDs starred by a user.
   * Returns [] on error.
   */
  async getUserStarredIds(userId) {
    try {
      const { data, error } = await supabase
        .from('showcase_stars')
        .select('project_id')
        .eq('user_id', userId);

      if (error) throw error;
      return data.map((row) => row.project_id);
    } catch (err) {
      console.error('marketplaceService.getUserStarredIds error:', err);
      return [];
    }
  },
};
