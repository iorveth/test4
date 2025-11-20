const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const { mean } = require('../utils/stats');
const router = express.Router();
const DATA_PATH = path.join(__dirname, '../../data/items.json');

// Cache for stats with file watching
let cachedStats = null;
let cacheValid = false;

// Initialize file watcher
let watcher = null;
const setupFileWatcher = () => {
  if (watcher) return;
  
  try {
    watcher = fs.watch ? fs.watch(DATA_PATH, () => {
      cacheValid = false;
      cachedStats = null;
    }) : null;
  } catch (error) {
    console.warn('File watching unavailable, stats will not be cached');
  }
};

// Calculate stats from items data
const calculateStats = (items) => {
  if (!items.length) {
    return { total: 0, averagePrice: 0 };
  }
  
  const prices = items.map(item => item.price);
  return {
    total: items.length,
    averagePrice: mean(prices)
  };
};

// Get cached or calculate new stats
const getStats = async () => {
  if (cacheValid && cachedStats) {
    return cachedStats;
  }
  
  const raw = await fs.readFile(DATA_PATH, 'utf8');
  const items = JSON.parse(raw);
  cachedStats = calculateStats(items);
  cacheValid = true;
  
  return cachedStats;
};

// GET /api/stats
router.get('/', async (req, res, next) => {
  try {
    setupFileWatcher();
    const stats = await getStats();
    res.json(stats);
  } catch (err) {
    next(err);
  }
});

// Clean up watcher when module is unloaded
process.on('exit', () => {
  if (watcher) {
    watcher.close();
  }
});

module.exports = router;