import React, { createContext, useCallback, useContext, useState } from 'react';

const DataContext = createContext();

export function DataProvider({ children }) {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchItems = useCallback(async (signal, options = {}) => {
    const {
      page = 1,
      limit = 20,
      q = '',
      sortBy = 'id',
      sortOrder = 'asc'
    } = options;

    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        sortBy,
        sortOrder,
        ...(q && { q })
      });

      const res = await fetch(`http://localhost:3001/api/items?${params}`, { signal });
      
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }
      
      const json = await res.json();
      
      if (!signal?.aborted) {
        // Handle both old format (direct array) and new format (with pagination)
        if (Array.isArray(json)) {
          setItems(json);
          setPagination(null);
        } else {
          setItems(json.data || []);
          setPagination(json.pagination || null);
        }
      }
    } catch (error) {
      if (error.name !== 'AbortError' && !signal?.aborted) {
        setError(error.message);
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  const searchItems = useCallback(async (searchTerm, signal) => {
    return fetchItems(signal, { q: searchTerm, page: 1 });
  }, [fetchItems]);

  return (
    <DataContext.Provider value={{
      items,
      pagination,
      loading,
      error,
      fetchItems,
      searchItems
    }}>
      {children}
    </DataContext.Provider>
  );
}

export const useData = () => useContext(DataContext);