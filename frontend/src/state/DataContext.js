import React, { createContext, useCallback, useContext, useState } from 'react';

const DataContext = createContext();

export function DataProvider({ children }) {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 10,
    totalItems: 0,
    totalPages: 1,
    hasMore: false
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  /**
   * Fetch items with pagination and optional search
   * @param {number} page - Page number
   * @param {string} query - Search query
   * @param {number} pageSize - Items per page
   */
  const fetchItems = useCallback(async (page = 1, query = '', pageSize = 10) => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        page: Math.max(1, page),
        pageSize: Math.max(1, Math.min(100, pageSize)),
        ...(query && { q: query })
      });

      const res = await fetch(`http://localhost:3001/api/items?${params}`);

      if (!res.ok) {
        throw new Error(`Failed to fetch items: ${res.statusText}`);
      }

      const json = await res.json();

      // Only update state if the component is still mounted
      setItems(json.data || []);
      setPagination(json.pagination || {});
      setError(null);
    } catch (err) {
      setError(err.message);
      setItems([]);
      console.error('Error fetching items:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Fetch a single item by ID
   * @param {number} id - Item ID
   */
  const fetchItemById = useCallback(async (id) => {
    try {
      const res = await fetch(`http://localhost:3001/api/items/${id}`);

      if (!res.ok) {
        throw new Error(`Item not found`);
      }

      return await res.json();
    } catch (err) {
      console.error('Error fetching item:', err);
      throw err;
    }
  }, []);

  /**
   * Create a new item
   * @param {Object} item - Item to create
   */
  const createItem = useCallback(async (item) => {
    try {
      const res = await fetch('http://localhost:3001/api/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item)
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || `Failed to create item: ${res.statusText}`);
      }

      const newItem = await res.json();
      setError(null);
      return newItem;
    } catch (err) {
      setError(err.message);
      console.error('Error creating item:', err);
      throw err;
    }
  }, []);

  const value = {
    items,
    pagination,
    isLoading,
    error,
    fetchItems,
    fetchItemById,
    createItem
  };

  return (
    <DataContext.Provider value={value}>
      {children}
    </DataContext.Provider>
  );
}

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
};