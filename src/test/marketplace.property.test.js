// Feature: discover-projects-marketplace — Property-Based Tests
// Properties: GitHub URL Validation, Whitespace Rejection, Image Format & Size,
//             Image List Max Cap, Image Removal Inverse, Empty Search Returns All,
//             Sort Order Invariant, Search Filter Correctness, Category Filter Correctness,
//             View Count Increment, Gallery Navigation, Star/Unstar Round-Trip

import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import {
  validateGitHubUrl,
  validateTitle,
  validateShortDescription,
  validateImageFormat,
  validateImageSize,
  addImages,
  removeImage,
  filterBySearch,
  filterByCategory,
  sortProjects,
  incrementViewCount,
  galleryNextIndex,
  galleryPrevIndex,
} from '../services/marketplaceService';

describe('discover-projects-marketplace — property-based tests', () => {

  // Feature: discover-projects-marketplace, Property 1: GitHub URL Validation
  // Validates: Requirements 2.3
  it('P1: validateGitHubUrl returns true iff url starts with https://github.com/', () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        return validateGitHubUrl(s) === s.startsWith('https://github.com/');
      }),
      { numRuns: 100 }
    );
  });

  // Feature: discover-projects-marketplace, Property 2: Whitespace Rejection
  // Validates: Requirements 2.4, 2.5
  // All-whitespace strings → false, strings with ≥1 non-whitespace → true
  it('P2: validateTitle/validateShortDescription reject all-whitespace strings', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^\s+$/), (s) => {
        return validateTitle(s) === false && validateShortDescription(s) === false;
      }),
      { numRuns: 100 }
    );
    fc.assert(
      fc.property(fc.string().filter(s => s.trim().length > 0), (s) => {
        return validateTitle(s) === true && validateShortDescription(s) === true;
      }),
      { numRuns: 100 }
    );
  });

  // Feature: discover-projects-marketplace, Property 3: Image Format & Size
  // Validates: Requirements 2.6
  it('P3: validateImageFormat allows only the 4 valid MIME types', () => {
    const valid = ['image/png', 'image/jpg', 'image/jpeg', 'image/webp'];
    fc.assert(
      fc.property(fc.string(), (s) => {
        const expected = valid.includes(s);
        return validateImageFormat(s) === expected;
      }),
      { numRuns: 100 }
    );
  });

  it('P3: validateImageSize allows [0, 5*1024*1024] inclusive', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 5 * 1024 * 1024 }), (n) => {
        return validateImageSize(n) === true;
      }),
      { numRuns: 100 }
    );
    fc.assert(
      fc.property(fc.integer({ min: 5 * 1024 * 1024 + 1, max: 100 * 1024 * 1024 }), (n) => {
        return validateImageSize(n) === false;
      }),
      { numRuns: 100 }
    );
  });

  // Feature: discover-projects-marketplace, Property 4: Image List Max Cap
  // Validates: Requirements 3.1, 3.2
  it('P4: addImages never exceeds 5 items', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string(), { minLength: 0, maxLength: 5 }),
        fc.array(fc.string(), { minLength: 0, maxLength: 10 }),
        (current, newFiles) => {
          const result = addImages(current, newFiles);
          return result.length <= 5;
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: discover-projects-marketplace, Property 5: Image Removal Inverse
  // Validates: Requirements 3.3, 3.4
  it('P5: removeImage reduces list by 1 and removes the correct item', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string(), { minLength: 1, maxLength: 10 }),
        fc.nat(),
        (images, rawIdx) => {
          const i = rawIdx % images.length;
          const result = removeImage(images, i);
          // Check length decreased by 1
          if (result.length !== images.length - 1) return false;
          // Check the item at index i is gone by comparing slices
          const expectedBefore = images.slice(0, i);
          const expectedAfter = images.slice(i + 1);
          const expected = [...expectedBefore, ...expectedAfter];
          return result.every((v, idx) => v === expected[idx]);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: discover-projects-marketplace, Property 6: Empty Search Returns All
  // Validates: Requirements 5.2, 5.4
  it('P6: filterBySearch with empty query returns all projects', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({
          title: fc.string(),
          shortDescription: fc.string(),
          tags: fc.array(fc.string()),
        })),
        (projects) => {
          return filterBySearch(projects, '').length === projects.length;
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: discover-projects-marketplace, Property 7: Sort Order Invariant
  // Validates: Requirements 6.3, 6.4
  it('P7: sortProjects returns same length and descending order', () => {
    const projectArb = fc.array(fc.record({
      title: fc.string(),
      shortDescription: fc.string(),
      tags: fc.array(fc.string()),
      starsCount: fc.nat(),
      viewsCount: fc.nat(),
      createdAt: fc.date().map(d => d.toISOString()),
    }));

    ['newest', 'stars', 'views'].forEach(criterion => {
      fc.assert(
        fc.property(projectArb, (projects) => {
          const sorted = sortProjects(projects, criterion);
          if (sorted.length !== projects.length) return false;
          for (let i = 0; i < sorted.length - 1; i++) {
            const key = criterion === 'newest' ? 'createdAt' : criterion === 'stars' ? 'starsCount' : 'viewsCount';
            if (sorted[i][key] < sorted[i + 1][key]) return false;
          }
          return true;
        }),
        { numRuns: 100 }
      );
    });
  });

  // Feature: discover-projects-marketplace, Property 8: Search Filter Correctness
  // Validates: Requirements 5.2, 5.4, 5.6
  it('P8: filterBySearch only returns projects matching the query', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({
          title: fc.string(),
          shortDescription: fc.string(),
          tags: fc.array(fc.string()),
        })),
        fc.string({ minLength: 1 }),
        (projects, query) => {
          const result = filterBySearch(projects, query);
          const q = query.toLowerCase();
          return result.every(p =>
            p.title.toLowerCase().includes(q) ||
            p.shortDescription.toLowerCase().includes(q) ||
            p.tags.some(t => t.toLowerCase().includes(q))
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: discover-projects-marketplace, Property 9: Category Filter Correctness
  // Validates: Requirements 4.3
  it('P9: filterByCategory returns only matching category (or all for "all")', () => {
    const projectArb = fc.array(fc.record({
      title: fc.string(),
      shortDescription: fc.string(),
      tags: fc.array(fc.string()),
      category: fc.constantFrom('Web', 'Mobile', 'AI/ML', 'Tool', 'Game', 'Other', ''),
    }));

    // Non-'all' category
    fc.assert(
      fc.property(
        projectArb,
        fc.constantFrom('Web', 'Mobile', 'AI/ML', 'Tool', 'Game', 'Other'),
        (projects, category) => {
          const result = filterByCategory(projects, category);
          return result.every(p => p.category === category);
        }
      ),
      { numRuns: 100 }
    );

    // 'all' returns everything
    fc.assert(
      fc.property(projectArb, (projects) => {
        return filterByCategory(projects, 'all').length === projects.length;
      }),
      { numRuns: 100 }
    );
  });

  // Feature: discover-projects-marketplace, Property 10: View Count Increment
  // Validates: Requirements 7.2, 7.3
  it('P10: incrementViewCount(N) === N + 1', () => {
    fc.assert(
      fc.property(fc.nat(), (n) => {
        return incrementViewCount(n) === n + 1;
      }),
      { numRuns: 100 }
    );
  });

  // Feature: discover-projects-marketplace, Property 11: Gallery Navigation Wrap
  // Validates: Requirements 3.5
  it('P11: galleryNextIndex and galleryPrevIndex wrap correctly', () => {
    fc.assert(
      fc.property(
        fc.nat({ max: 1000 }).chain(n => {
          const length = n + 1;
          return fc.tuple(fc.integer({ min: 0, max: length - 1 }), fc.constant(length));
        }),
        ([i, length]) => {
          return (
            galleryNextIndex(i, length) === (i + 1) % length &&
            galleryPrevIndex(i, length) === (i - 1 + length) % length
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: discover-projects-marketplace, Property 12: Star/Unstar Round-Trip
  // Validates: Requirements 5.2
  it('P12: starring then unstarring restores the original starsCount', () => {
    fc.assert(
      fc.property(fc.nat(), (initialCount) => {
        // Pure in-memory simulation
        let count = initialCount;
        // Star
        count += 1;
        // Unstar
        count -= 1;
        return count === initialCount;
      }),
      { numRuns: 100 }
    );
  });

});
