const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const router = express.Router();
const DATA_PATH = path.join(__dirname, '../../../data/items.json');

/**
 * Read items data asynchronously
 * @returns {Promise<Array>} Array of items
 * @throws {Error} If file read fails
 */
async function readData() {
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`Failed to read data: ${err.message}`);
  }
}

/**
 * Write items data asynchronously
 * @param {Array} data - Items to write
 * @throws {Error} If file write fails
 */
async function writeData(data) {
  try {
    await fs.writeFile(DATA_PATH, JSON.stringify(data, null, 2));
  } catch (err) {
    throw new Error(`Failed to write data: ${err.message}`);
  }
}

/**
 * Validate item payload
 * @param {Object} item - Item to validate
 * @throws {Error} If validation fails
 */
function validateItem(item) {
  if (!item || typeof item !== 'object') {
    throw new Error('Item must be an object');
  }
  if (!item.name || typeof item.name !== 'string' || item.name.trim() === '') {
    throw new Error('Item name is required and must be a non-empty string');
  }
  if (!item.price || typeof item.price !== 'number' || item.price <= 0) {
    throw new Error('Item price is required and must be a positive number');
  }
  if (!item.category || typeof item.category !== 'string' || item.category.trim() === '') {
    throw new Error('Item category is required and must be a non-empty string');
  }
}

/**
 * GET /api/items
 * Retrieve paginated list of items with optional search
 * Query params:
 *   - page: Page number (default: 1)
 *   - pageSize: Items per page (default: 10, max: 100)
 *   - q: Search query (searches name and category)
 */
router.get('/', async (req, res, next) => {
  try {
    const data = await readData();
    let results = data;

    // Filter by search query
    if (req.query.q) {
      const query = req.query.q.toLowerCase();
      results = results.filter(item =>
        item.name.toLowerCase().includes(query) ||
        (item.category && item.category.toLowerCase().includes(query))
      );
    }

    // Pagination
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize) || 10));
    const totalItems = results.length;
    const totalPages = Math.ceil(totalItems / pageSize);
    const startIdx = (page - 1) * pageSize;
    const endIdx = startIdx + pageSize;

    const paginatedResults = results.slice(startIdx, endIdx);

    res.json({
      data: paginatedResults,
      pagination: {
        page,
        pageSize,
        totalItems,
        totalPages,
        hasMore: page < totalPages
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/items/:id
 * Retrieve a single item by ID
 */
router.get('/:id', async (req, res, next) => {
  try {
    const data = await readData();
    const item = data.find(i => i.id === parseInt(req.params.id, 10));

    if (!item) {
      const err = new Error('Item not found');
      err.status = 404;
      throw err;
    }

    res.json(item);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/items
 * Create a new item
 * Body: { name, category, price }
 */
router.post('/', async (req, res, next) => {
  try {
    const item = req.body;

    // Validate payload
    validateItem(item);

    const data = await readData();
    const newItem = {
      id: Math.max(0, ...data.map(i => i.id)) + 1,
      name: item.name.trim(),
      category: item.category.trim(),
      price: parseFloat(item.price)
    };

    data.push(newItem);
    await writeData(data);

    res.status(201).json(newItem);
  } catch (err) {
    next(err);
  }
});

module.exports = router;