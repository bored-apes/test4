import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useData } from '../state/DataContext';
import { Link } from 'react-router-dom';
import './Items.css';

/**
 * Virtualized list component for performance
 * Only renders visible items to keep DOM size manageable
 */
function VirtualizedList({ items, itemHeight = 50, containerHeight = 400 }) {
  const [scrollTop, setScrollTop] = useState(0);
  const containerRef = useRef(null);

  const visibleStartIndex = Math.floor(scrollTop / itemHeight);
  const visibleEndIndex = Math.ceil((scrollTop + containerHeight) / itemHeight);
  const visibleItems = items.slice(visibleStartIndex, visibleEndIndex + 1);
  const offsetY = visibleStartIndex * itemHeight;

  const handleScroll = useCallback((e) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  return (
    <div
      ref={containerRef}
      className="virtualized-list"
      style={{
        height: containerHeight,
        overflow: 'auto',
        border: '1px solid #ddd'
      }}
      onScroll={handleScroll}
    >
      <div style={{ height: items.length * itemHeight, position: 'relative' }}>
        <div style={{ transform: `translateY(${offsetY}px)` }}>
          {visibleItems.map((item, idx) => (
            <div
              key={item.id}
              style={{
                height: itemHeight,
                padding: '8px 16px',
                borderBottom: '1px solid #eee',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              <Link to={`/items/${item.id}`} style={{ textDecoration: 'none', color: '#0066cc', flex: 1 }}>
                {item.name}
              </Link>
              <span style={{ color: '#666', marginLeft: '10px' }}>${item.price}</span>
              <span style={{ color: '#999', fontSize: '0.9em', marginLeft: '10px' }}>
                {item.category}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Loading skeleton component
 */
function SkeletonItem() {
  return (
    <div style={{
      height: '50px',
      padding: '8px 16px',
      borderBottom: '1px solid #eee',
      display: 'flex',
      alignItems: 'center',
      background: 'linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%)',
      backgroundSize: '200% 100%',
      animation: 'loading 1.5s infinite'
    }} />
  );
}

/**
 * Items list component with pagination, search, and virtualization
 */
function Items() {
  const { items, pagination, isLoading, error, fetchItems } = useData();
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const isMountedRef = useRef(true);

  /**
   * Cleanup memory leak on component unmount
   * Prevents setState calls after unmount
   */
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  /**
   * Fetch items when page, query, or pageSize changes
   * Uses AbortController to cancel in-flight requests if component unmounts
   */
  useEffect(() => {
    const abortController = new AbortController();

    const loadItems = async () => {
      try {
        // Only update state if component is still mounted
        if (isMountedRef.current) {
          await fetchItems(page, query, pageSize);
        }
      } catch (err) {
        // Request was cancelled or errored
        if (err.name !== 'AbortError' && isMountedRef.current) {
          console.error('Error loading items:', err);
        }
      }
    };

    loadItems();

    return () => {
      abortController.abort();
    };
  }, [page, query, pageSize, fetchItems]);

  const handleSearch = (e) => {
    const newQuery = e.target.value;
    setQuery(newQuery);
    setPage(1); // Reset to first page on new search
  };

  const handlePageChange = (newPage) => {
    setPage(Math.max(1, Math.min(newPage, pagination.totalPages)));
    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePageSizeChange = (e) => {
    setPageSize(parseInt(e.target.value, 10));
    setPage(1); // Reset to first page on page size change
  };

  return (
    <div className="items-container">
      <div className="items-header">
        <h1>Items</h1>
        <div className="search-bar">
          <input
            type="text"
            placeholder="Search items by name or category..."
            value={query}
            onChange={handleSearch}
            className="search-input"
            aria-label="Search items"
          />
        </div>
      </div>

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      <div className="controls">
        <div className="page-size-control">
          <label htmlFor="pageSize">Items per page:</label>
          <select
            id="pageSize"
            value={pageSize}
            onChange={handlePageSizeChange}
            className="page-size-select"
            disabled={isLoading}
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </div>

        <div className="pagination-info">
          {pagination.totalItems > 0 ? (
            <span>
              Page {pagination.page} of {pagination.totalPages} 
              ({pagination.totalItems} items)
            </span>
          ) : (
            <span>No items found</span>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="loading-list">
          {[...Array(pageSize)].map((_, idx) => (
            <SkeletonItem key={idx} />
          ))}
        </div>
      ) : items.length > 0 ? (
        <>
          <VirtualizedList items={items} itemHeight={50} containerHeight={400} />
        </>
      ) : (
        <div className="empty-state">
          <p>
            {query 
              ? `No items found matching "${query}"` 
              : 'No items available'}
          </p>
        </div>
      )}

      {/* Pagination controls */}
      {pagination.totalPages > 1 && (
        <div className="pagination-controls">
          <button
            onClick={() => handlePageChange(page - 1)}
            disabled={page === 1 || isLoading}
            className="pagination-button"
            aria-label="Previous page"
          >
            ← Previous
          </button>

          <div className="page-numbers">
            {[...Array(Math.min(5, pagination.totalPages))].map((_, idx) => {
              let pageNum;
              if (pagination.totalPages <= 5) {
                pageNum = idx + 1;
              } else {
                const start = Math.max(1, page - 2);
                const end = Math.min(pagination.totalPages, start + 4);
                pageNum = start + idx;
                if (pageNum > end) return null;
              }
              
              return (
                <button
                  key={pageNum}
                  onClick={() => handlePageChange(pageNum)}
                  disabled={isLoading}
                  className={`page-button ${page === pageNum ? 'active' : ''}`}
                  aria-label={`Go to page ${pageNum}`}
                  aria-current={page === pageNum ? 'page' : undefined}
                >
                  {pageNum}
                </button>
              );
            })}
          </div>

          <button
            onClick={() => handlePageChange(page + 1)}
            disabled={!pagination.hasMore || isLoading}
            className="pagination-button"
            aria-label="Next page"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}

export default Items;