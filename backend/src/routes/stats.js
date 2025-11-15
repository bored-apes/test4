const express = require('express');
const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const router = express.Router();
const DATA_PATH = path.join(__dirname, '../../data/items.json');

/**
 * Stats cache with file watching
 * Caches stats and invalidates on file changes to avoid redundant calculations
 */
class StatsCache {
  constructor(filePath) {
    this.filePath = filePath;
    this.cache = null;
    this.watcher = null;
    this.watcherTimeout = null;
  }

  /**
   * Calculate stats from items data
   * @param {Array} items - Array of items
   * @returns {Object} Stats object
   */
  calculateStats(items) {
    if (!items || items.length === 0) {
      return {
        total: 0,
        averagePrice: 0,
        minPrice: 0,
        maxPrice: 0,
        byCategory: {}
      };
    }

    const byCategory = {};
    let totalPrice = 0;
    let minPrice = Infinity;
    let maxPrice = -Infinity;

    items.forEach(item => {
      const price = item.price || 0;
      totalPrice += price;
      minPrice = Math.min(minPrice, price);
      maxPrice = Math.max(maxPrice, price);

      if (item.category) {
        if (!byCategory[item.category]) {
          byCategory[item.category] = { count: 0, totalPrice: 0 };
        }
        byCategory[item.category].count += 1;
        byCategory[item.category].totalPrice += price;
      }
    });

    // Calculate average price per category
    Object.keys(byCategory).forEach(category => {
      byCategory[category].avgPrice = 
        byCategory[category].totalPrice / byCategory[category].count;
    });

    return {
      total: items.length,
      averagePrice: parseFloat((totalPrice / items.length).toFixed(2)),
      minPrice: minPrice === Infinity ? 0 : minPrice,
      maxPrice: maxPrice === -Infinity ? 0 : maxPrice,
      byCategory
    };
  }

  /**
   * Invalidate cache on file change
   * Uses debounce to avoid multiple recalculations from rapid file writes
   */
  invalidateCache() {
    clearTimeout(this.watcherTimeout);
    this.cache = null;
    // Debounce: wait 100ms before actually clearing cache
    this.watcherTimeout = setTimeout(() => {
      this.cache = null;
    }, 100);
  }

  /**
   * Start watching file for changes
   */
  startWatching() {
    if (this.watcher) return;

    try {
      this.watcher = fsSync.watch(this.filePath, () => {
        this.invalidateCache();
      });
    } catch (err) {
      console.warn(`Failed to watch ${this.filePath}: ${err.message}`);
    }
  }

  /**
   * Stop watching file
   */
  stopWatching() {
    if (this.watcher) {
      this.watcher.close();
      this.watcher = null;
    }
    clearTimeout(this.watcherTimeout);
  }

  /**
   * Get cached stats or compute from file
   * @returns {Promise<Object>} Stats object
   */
  async get() {
    // Return cached stats if available
    if (this.cache) {
      return this.cache;
    }

    try {
      const raw = await fs.readFile(this.filePath, 'utf-8');
      const items = JSON.parse(raw);
      const stats = this.calculateStats(items);
      
      // Cache the result
      this.cache = stats;
      
      // Ensure watcher is active
      this.startWatching();
      
      return stats;
    } catch (err) {
      throw new Error(`Failed to compute stats: ${err.message}`);
    }
  }
}

// Initialize cache with file watcher
const cache = new StatsCache(DATA_PATH);

/**
 * GET /api/stats
 * Retrieve cached statistics about items
 * Cache is invalidated when the data file changes
 */
router.get('/', async (req, res, next) => {
  try {
    const stats = await cache.get();
    res.json(stats);
  } catch (err) {
    next(err);
  }
});

module.exports = router;