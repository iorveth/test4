const request = require('supertest');
const express = require('express');
const fs = require('fs').promises;
const itemsRouter = require('../../routes/items');

// Mock fs module
jest.mock('fs', () => ({
  promises: {
    readFile: jest.fn(),
    writeFile: jest.fn()
  }
}));

describe('Items Routes', () => {
  let app;

  beforeEach(() => {
    // Create express app for testing
    app = express();
    app.use(express.json());
    app.use('/api/items', itemsRouter);
    
    // Error handler middleware
    app.use((err, req, res, next) => {
      res.status(err.status || 500).json({ error: err.message });
    });

    // Reset mocks
    jest.clearAllMocks();
  });

  describe('GET /api/items', () => {
    it('should return all items when no query parameters', async () => {
      // Arrange
      fs.readFile.mockResolvedValue(JSON.stringify(global.mockData));

      // Act
      const response = await request(app)
        .get('/api/items')
        .expect(200);

      // Assert
      expect(response.body).toEqual(global.mockData);
      expect(fs.readFile).toHaveBeenCalledWith(
        expect.stringContaining('data/items.json'),
        'utf8'
      );
    });

    it('should filter items by query parameter', async () => {
      // Arrange
      fs.readFile.mockResolvedValue(JSON.stringify(global.mockData));
      const expectedFiltered = global.mockData.filter(item => 
        item.name.toLowerCase().includes('laptop')
      );

      // Act
      const response = await request(app)
        .get('/api/items?q=laptop')
        .expect(200);

      // Assert
      expect(response.body).toEqual(expectedFiltered);
      expect(response.body).toHaveLength(1);
      expect(response.body[0].name).toBe('Laptop Pro');
    });

    it('should filter items case insensitively', async () => {
      // Arrange
      fs.readFile.mockResolvedValue(JSON.stringify(global.mockData));

      // Act
      const response = await request(app)
        .get('/api/items?q=LAPTOP')
        .expect(200);

      // Assert
      expect(response.body).toHaveLength(1);
      expect(response.body[0].name).toBe('Laptop Pro');
    });

    it('should return empty array when no items match query', async () => {
      // Arrange
      fs.readFile.mockResolvedValue(JSON.stringify(global.mockData));

      // Act
      const response = await request(app)
        .get('/api/items?q=nonexistent')
        .expect(200);

      // Assert
      expect(response.body).toEqual([]);
    });

    it('should limit results when limit parameter is provided', async () => {
      // Arrange
      fs.readFile.mockResolvedValue(JSON.stringify(global.mockData));

      // Act
      const response = await request(app)
        .get('/api/items?limit=3')
        .expect(200);

      // Assert
      expect(response.body).toHaveLength(3);
      expect(response.body).toEqual(global.mockData.slice(0, 3));
    });

    it('should apply both filter and limit', async () => {
      // Arrange
      const electronicsItems = [
        { "id": 1, "name": "Laptop Pro", "category": "Electronics", "price": 2499 },
        { "id": 2, "name": "Electronics Headphones", "category": "Electronics", "price": 399 },
        { "id": 3, "name": "Electronics Monitor", "category": "Electronics", "price": 999 }
      ];
      fs.readFile.mockResolvedValue(JSON.stringify(electronicsItems));

      // Act
      const response = await request(app)
        .get('/api/items?q=electronics&limit=2')
        .expect(200);

      // Assert
      expect(response.body).toHaveLength(2);
      expect(response.body.every(item => 
        item.name.toLowerCase().includes('electronics')
      )).toBe(true);
    });

    it('should handle file read errors', async () => {
      // Arrange
      fs.readFile.mockRejectedValue(new Error('File not found'));

      // Act & Assert
      const response = await request(app)
        .get('/api/items')
        .expect(500);

      expect(response.body.error).toBe('File not found');
    });

    it('should handle invalid JSON data', async () => {
      // Arrange
      fs.readFile.mockResolvedValue('invalid json');

      // Act & Assert
      const response = await request(app)
        .get('/api/items')
        .expect(500);

      expect(response.body.error).toContain('Unexpected token');
    });
  });

  describe('GET /api/items/:id', () => {
    it('should return specific item by id', async () => {
      // Arrange
      fs.readFile.mockResolvedValue(JSON.stringify(global.mockData));
      const expectedItem = global.mockData[0];

      // Act
      const response = await request(app)
        .get('/api/items/1')
        .expect(200);

      // Assert
      expect(response.body).toEqual(expectedItem);
    });

    it('should return 404 when item not found', async () => {
      // Arrange
      fs.readFile.mockResolvedValue(JSON.stringify(global.mockData));

      // Act & Assert
      const response = await request(app)
        .get('/api/items/999')
        .expect(404);

      expect(response.body.error).toBe('Item not found');
    });

    it('should handle non-numeric id parameter', async () => {
      // Arrange
      fs.readFile.mockResolvedValue(JSON.stringify(global.mockData));

      // Act & Assert
      const response = await request(app)
        .get('/api/items/abc')
        .expect(404);

      expect(response.body.error).toBe('Item not found');
    });

    it('should handle file read errors for specific item', async () => {
      // Arrange
      fs.readFile.mockRejectedValue(new Error('Database error'));

      // Act & Assert
      const response = await request(app)
        .get('/api/items/1')
        .expect(500);

      expect(response.body.error).toBe('Database error');
    });
  });

  describe('POST /api/items', () => {
    it('should create new item successfully', async () => {
      // Arrange
      const newItem = {
        name: 'Test Item',
        category: 'Test Category',
        price: 100
      };
      const existingData = [...global.mockData];
      fs.readFile.mockResolvedValue(JSON.stringify(existingData));
      fs.writeFile.mockResolvedValue();

      // Mock Date.now() to get predictable id
      const mockTimestamp = 1234567890;
      jest.spyOn(Date, 'now').mockReturnValue(mockTimestamp);

      // Act
      const response = await request(app)
        .post('/api/items')
        .send(newItem)
        .expect(201);

      // Assert
      expect(response.body).toEqual({
        ...newItem,
        id: mockTimestamp
      });

      // Verify file operations
      expect(fs.readFile).toHaveBeenCalledWith(
        expect.stringContaining('data/items.json'),
        'utf8'
      );
      expect(fs.writeFile).toHaveBeenCalledWith(
        expect.stringContaining('data/items.json'),
        expect.stringMatching(/.*Test Item.*/),
        'utf8'
      );

      // Cleanup
      Date.now.mockRestore();
    });

    it('should handle empty request body', async () => {
      // Arrange
      const existingData = [...global.mockData];
      fs.readFile.mockResolvedValue(JSON.stringify(existingData));
      fs.writeFile.mockResolvedValue();

      const mockTimestamp = 1234567890;
      jest.spyOn(Date, 'now').mockReturnValue(mockTimestamp);

      // Act
      const response = await request(app)
        .post('/api/items')
        .send({})
        .expect(201);

      // Assert
      expect(response.body).toEqual({ id: mockTimestamp });

      // Cleanup
      Date.now.mockRestore();
    });

    it('should handle file read errors during creation', async () => {
      // Arrange
      const newItem = { name: 'Test Item', category: 'Test', price: 100 };
      fs.readFile.mockRejectedValue(new Error('Cannot read data'));

      // Act & Assert
      const response = await request(app)
        .post('/api/items')
        .send(newItem)
        .expect(500);

      expect(response.body.error).toBe('Cannot read data');
      expect(fs.writeFile).not.toHaveBeenCalled();
    });

    it('should handle file write errors during creation', async () => {
      // Arrange
      const newItem = { name: 'Test Item', category: 'Test', price: 100 };
      fs.readFile.mockResolvedValue(JSON.stringify(global.mockData));
      fs.writeFile.mockRejectedValue(new Error('Cannot write data'));

      // Act & Assert
      const response = await request(app)
        .post('/api/items')
        .send(newItem)
        .expect(500);

      expect(response.body.error).toBe('Cannot write data');
    });

    it('should preserve existing data when adding new item', async () => {
      // Arrange
      const newItem = { name: 'New Item', category: 'New', price: 50 };
      const existingData = [...global.mockData];
      fs.readFile.mockResolvedValue(JSON.stringify(existingData));
      fs.writeFile.mockResolvedValue();

      const mockTimestamp = 1234567890;
      jest.spyOn(Date, 'now').mockReturnValue(mockTimestamp);

      // Act
      await request(app)
        .post('/api/items')
        .send(newItem)
        .expect(201);

      // Assert
      const writeCallArgs = fs.writeFile.mock.calls[0];
      const writtenData = JSON.parse(writeCallArgs[1]);
      
      expect(writtenData).toHaveLength(existingData.length + 1);
      expect(writtenData.slice(0, -1)).toEqual(existingData);
      expect(writtenData[writtenData.length - 1]).toEqual({
        ...newItem,
        id: mockTimestamp
      });

      // Cleanup
      Date.now.mockRestore();
    });
  });
});