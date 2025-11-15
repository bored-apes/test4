const request = require('supertest');
const express = require('express');
const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const itemsRouter = require('../items');

// Create test app
const createTestApp = () => {
  const app = express();
  app.use(express.json());
  app.use('/api/items', itemsRouter);
  
  // Simple error handler
  app.use((err, req, res, next) => {
    const status = err.status || 500;
    res.status(status).json({ error: err.message });
  });

  return app;
};

// Test data
const testDataPath = path.join(__dirname, '../../../data/items.json');
const originalData = [
  { id: 1, name: 'Laptop Pro', category: 'Electronics', price: 2499 },
  { id: 2, name: 'Noise Cancelling Headphones', category: 'Electronics', price: 399 },
  { id: 3, name: 'Ultra-Wide Monitor', category: 'Electronics', price: 999 },
  { id: 4, name: 'Ergonomic Chair', category: 'Furniture', price: 799 },
  { id: 5, name: 'Standing Desk', category: 'Furniture', price: 1199 }
];

// Setup and teardown
beforeAll(async () => {
  // Ensure test data file exists
  try {
    await fs.writeFile(testDataPath, JSON.stringify(originalData, null, 2));
  } catch (err) {
    console.warn('Could not setup test data:', err.message);
  }
});

afterEach(async () => {
  // Restore original data after each test
  try {
    await fs.writeFile(testDataPath, JSON.stringify(originalData, null, 2));
  } catch (err) {
    console.warn('Could not restore test data:', err.message);
  }
});

describe('GET /api/items', () => {
  it('should return all items with pagination info', async () => {
    const app = createTestApp();
    const res = await request(app)
      .get('/api/items')
      .expect('Content-Type', /json/)
      .expect(200);

    expect(res.body).toHaveProperty('data');
    expect(res.body).toHaveProperty('pagination');
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.pagination).toHaveProperty('page');
    expect(res.body.pagination).toHaveProperty('totalItems');
  });

  it('should paginate results correctly', async () => {
    const app = createTestApp();
    
    // First page with pageSize=2
    const res1 = await request(app)
      .get('/api/items?page=1&pageSize=2')
      .expect(200);

    expect(res1.body.data.length).toBe(2);
    expect(res1.body.pagination.page).toBe(1);
    expect(res1.body.pagination.pageSize).toBe(2);
    expect(res1.body.pagination.totalItems).toBe(5);
    expect(res1.body.pagination.totalPages).toBe(3);
    expect(res1.body.pagination.hasMore).toBe(true);

    // Second page
    const res2 = await request(app)
      .get('/api/items?page=2&pageSize=2')
      .expect(200);

    expect(res2.body.data.length).toBe(2);
    expect(res2.body.pagination.page).toBe(2);
    expect(res2.body.pagination.hasMore).toBe(true);

    // Third page
    const res3 = await request(app)
      .get('/api/items?page=3&pageSize=2')
      .expect(200);

    expect(res3.body.data.length).toBe(1);
    expect(res3.body.pagination.page).toBe(3);
    expect(res3.body.pagination.hasMore).toBe(false);
  });

  it('should search by name', async () => {
    const app = createTestApp();
    const res = await request(app)
      .get('/api/items?q=Laptop')
      .expect(200);

    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].name).toBe('Laptop Pro');
    expect(res.body.pagination.totalItems).toBe(1);
  });

  it('should search by category', async () => {
    const app = createTestApp();
    const res = await request(app)
      .get('/api/items?q=Furniture')
      .expect(200);

    expect(res.body.data.length).toBe(2);
    expect(res.body.pagination.totalItems).toBe(2);
    res.body.data.forEach(item => {
      expect(item.category).toBe('Furniture');
    });
  });

  it('should handle case-insensitive search', async () => {
    const app = createTestApp();
    const res = await request(app)
      .get('/api/items?q=ELECTRONICS')
      .expect(200);

    expect(res.body.data.length).toBe(3);
    expect(res.body.pagination.totalItems).toBe(3);
  });

  it('should combine search and pagination', async () => {
    const app = createTestApp();
    const res = await request(app)
      .get('/api/items?q=Electronics&pageSize=2&page=1')
      .expect(200);

    expect(res.body.data.length).toBe(2);
    expect(res.body.pagination.totalItems).toBe(3);
    expect(res.body.pagination.totalPages).toBe(2);
  });

  it('should return empty results for no matches', async () => {
    const app = createTestApp();
    const res = await request(app)
      .get('/api/items?q=NonExistent')
      .expect(200);

    expect(res.body.data.length).toBe(0);
    expect(res.body.pagination.totalItems).toBe(0);
  });

  it('should enforce max pageSize', async () => {
    const app = createTestApp();
    const res = await request(app)
      .get('/api/items?pageSize=1000')
      .expect(200);

    // Max pageSize is 100
    expect(res.body.pagination.pageSize).toBe(100);
  });
});

describe('GET /api/items/:id', () => {
  it('should return a single item by id', async () => {
    const app = createTestApp();
    const res = await request(app)
      .get('/api/items/1')
      .expect(200);

    expect(res.body.id).toBe(1);
    expect(res.body.name).toBe('Laptop Pro');
    expect(res.body.price).toBe(2499);
  });

  it('should return 404 for non-existent item', async () => {
    const app = createTestApp();
    const res = await request(app)
      .get('/api/items/999')
      .expect(404);

    expect(res.body.error).toContain('not found');
  });

  it('should handle invalid id format gracefully', async () => {
    const app = createTestApp();
    const res = await request(app)
      .get('/api/items/invalid')
      .expect(404);

    expect(res.body.error).toBeDefined();
  });
});

describe('POST /api/items', () => {
  it('should create a new item', async () => {
    const app = createTestApp();
    const newItem = {
      name: 'Test Item',
      category: 'Test',
      price: 99.99
    };

    const res = await request(app)
      .post('/api/items')
      .send(newItem)
      .expect('Content-Type', /json/)
      .expect(201);

    expect(res.body.id).toBeDefined();
    expect(res.body.name).toBe('Test Item');
    expect(res.body.category).toBe('Test');
    expect(res.body.price).toBe(99.99);
  });

  it('should validate required fields', async () => {
    const app = createTestApp();

    // Missing name
    let res = await request(app)
      .post('/api/items')
      .send({ category: 'Test', price: 99.99 })
      .expect(400);
    expect(res.body.error).toContain('name');

    // Missing category
    res = await request(app)
      .post('/api/items')
      .send({ name: 'Test', price: 99.99 })
      .expect(400);
    expect(res.body.error).toContain('category');

    // Missing price
    res = await request(app)
      .post('/api/items')
      .send({ name: 'Test', category: 'Test' })
      .expect(400);
    expect(res.body.error).toContain('price');
  });

  it('should validate empty strings', async () => {
    const app = createTestApp();

    const res = await request(app)
      .post('/api/items')
      .send({ name: '  ', category: 'Test', price: 99.99 })
      .expect(400);

    expect(res.body.error).toContain('name');
  });

  it('should validate positive price', async () => {
    const app = createTestApp();

    const res = await request(app)
      .post('/api/items')
      .send({ name: 'Test', category: 'Test', price: -10 })
      .expect(400);

    expect(res.body.error).toContain('price');
  });

  it('should validate price is a number', async () => {
    const app = createTestApp();

    const res = await request(app)
      .post('/api/items')
      .send({ name: 'Test', category: 'Test', price: 'not-a-number' })
      .expect(400);

    expect(res.body.error).toContain('price');
  });

  it('should trim whitespace from fields', async () => {
    const app = createTestApp();

    const res = await request(app)
      .post('/api/items')
      .send({ name: '  Test Item  ', category: '  Category  ', price: 99.99 })
      .expect(201);

    expect(res.body.name).toBe('Test Item');
    expect(res.body.category).toBe('Category');
  });

  it('should assign unique incrementing ids', async () => {
    const app = createTestApp();

    // Create first item
    const res1 = await request(app)
      .post('/api/items')
      .send({ name: 'Item 1', category: 'Test', price: 10 })
      .expect(201);

    const id1 = res1.body.id;

    // Create second item
    const res2 = await request(app)
      .post('/api/items')
      .send({ name: 'Item 2', category: 'Test', price: 20 })
      .expect(201);

    const id2 = res2.body.id;

    expect(id2).toBeGreaterThan(id1);
  });

  it('should handle invalid payload type', async () => {
    const app = createTestApp();

    const res = await request(app)
      .post('/api/items')
      .send('not-an-object')
      .expect(400);

    expect(res.body.error).toBeDefined();
  });
});
