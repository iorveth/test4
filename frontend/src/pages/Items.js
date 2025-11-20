import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useData } from '../state/DataContext';
import { Link } from 'react-router-dom';
import VirtualizedItemsList from '../components/VirtualizedItemsList';
import './Items.css';

function LoadingSkeleton({ count = 5 }) {
  return (
    <div className="skeleton-container">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton-item">
          <div className="skeleton-line"></div>
        </div>
      ))}
    </div>
  );
}

function SearchInput({ value, onChange, onSubmit, loading }) {
  return (
    <form onSubmit={onSubmit} className="search-form">
      <input
        type="text"
        value={value}
        onChange={onChange}
        placeholder="Search items..."
        className="search-input"
        disabled={loading}
        aria-label="Search items"
      />
      <button 
        type="submit" 
        className="search-button"
        disabled={loading}
        aria-label="Submit search"
      >
        {loading ? '⏳' : '🔍'}
      </button>
    </form>
  );
}

function Pagination({ pagination, onPageChange, loading }) {
  if (!pagination || pagination.totalPages <= 1) return null;

  const { currentPage, totalPages, hasNext, hasPrev } = pagination;
  
  // Generate page numbers to show
  const pageNumbers = useMemo(() => {
    const pages = [];
    const maxPagesToShow = 5;
    const half = Math.floor(maxPagesToShow / 2);
    
    let start = Math.max(1, currentPage - half);
    let end = Math.min(totalPages, start + maxPagesToShow - 1);
    
    // Adjust start if we're near the end
    if (end - start + 1 < maxPagesToShow) {
      start = Math.max(1, end - maxPagesToShow + 1);
    }
    
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    
    return pages;
  }, [currentPage, totalPages]);

  return (
    <nav className="pagination" aria-label="Items pagination">
      <button
        onClick={() => onPageChange(currentPage - 1)}
        disabled={!hasPrev || loading}
        className="pagination-button"
        aria-label="Go to previous page"
      >
        ← Prev
      </button>
      
      {pageNumbers[0] > 1 && (
        <>
          <button
            onClick={() => onPageChange(1)}
            className="pagination-button"
            disabled={loading}
          >
            1
          </button>
          {pageNumbers[0] > 2 && <span className="pagination-ellipsis">...</span>}
        </>
      )}
      
      {pageNumbers.map(page => (
        <button
          key={page}
          onClick={() => onPageChange(page)}
          disabled={loading}
          className={`pagination-button ${page === currentPage ? 'active' : ''}`}
          aria-current={page === currentPage ? 'page' : undefined}
        >
          {page}
        </button>
      ))}
      
      {pageNumbers[pageNumbers.length - 1] < totalPages && (
        <>
          {pageNumbers[pageNumbers.length - 1] < totalPages - 1 && (
            <span className="pagination-ellipsis">...</span>
          )}
          <button
            onClick={() => onPageChange(totalPages)}
            className="pagination-button"
            disabled={loading}
          >
            {totalPages}
          </button>
        </>
      )}
      
      <button
        onClick={() => onPageChange(currentPage + 1)}
        disabled={!hasNext || loading}
        className="pagination-button"
        aria-label="Go to next page"
      >
        Next →
      </button>
    </nav>
  );
}

function Items() {
  const { items, pagination, loading, error, fetchItems } = useData();
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [useVirtualization, setUseVirtualization] = useState(false);

  // Debounced search effect
  useEffect(() => {
    const abortController = new AbortController();
    const timeoutId = setTimeout(() => {
      fetchItems(abortController.signal, {
        page: currentPage,
        limit: 20,
        q: searchTerm.trim()
      }).catch((error) => {
        if (error.name !== 'AbortError') {
          console.error('Failed to fetch items:', error);
        }
      });
    }, searchTerm ? 300 : 0); // Debounce search, but load immediately if no search

    return () => {
      clearTimeout(timeoutId);
      abortController.abort();
    };
  }, [fetchItems, currentPage, searchTerm]);

  const handleSearchChange = useCallback((e) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1); // Reset to first page on search
  }, []);

  const handleSearchSubmit = useCallback((e) => {
    e.preventDefault();
    setCurrentPage(1);
  }, []);

  const handlePageChange = useCallback((page) => {
    setCurrentPage(page);
    window.scrollTo(0, 0); // Scroll to top on page change
  }, []);

  const shouldUseVirtualization = useMemo(() => {
    return useVirtualization && items.length > 50; // Auto-enable for large lists
  }, [useVirtualization, items.length]);

  const toggleVirtualization = useCallback(() => {
    setUseVirtualization(prev => !prev);
  }, []);

  if (error) {
    return (
      <div className="error-container" role="alert">
        <h2>Error Loading Items</h2>
        <p>{error}</p>
        <button 
          onClick={() => window.location.reload()} 
          className="retry-button"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <main className="items-page">
      <header className="items-header">
        <h1>Items</h1>
        <SearchInput
          value={searchTerm}
          onChange={handleSearchChange}
          onSubmit={handleSearchSubmit}
          loading={loading}
        />
      </header>

      {/* View Toggle */}
      {items.length > 20 && (
        <div className="view-toggle">
          <span className="view-toggle-label">View:</span>
          <button
            className={`view-toggle-button ${!useVirtualization ? 'active' : ''}`}
            onClick={() => setUseVirtualization(false)}
            aria-pressed={!useVirtualization}
          >
            📄 Standard
          </button>
          <button
            className={`view-toggle-button ${useVirtualization ? 'active' : ''}`}
            onClick={() => setUseVirtualization(true)}
            aria-pressed={useVirtualization}
          >
            ⚡ Virtualized
          </button>
        </div>
      )}

      {/* Results info */}
      {pagination && (
        <div className="results-info">
          Showing {items.length} of {pagination.totalItems} items
          {searchTerm && ` for "${searchTerm}"`}
          {shouldUseVirtualization && ' (virtualized view)'}
        </div>
      )}

      {/* Items list */}
      {loading && items.length === 0 ? (
        <LoadingSkeleton />
      ) : items.length === 0 ? (
        <div className="empty-state">
          <p>
            {searchTerm 
              ? `No items found for "${searchTerm}"` 
              : 'No items available'
            }
          </p>
        </div>
      ) : (
        <>
          {shouldUseVirtualization ? (
            <VirtualizedItemsList
              items={items}
              height={Math.min(600, Math.max(200, items.length * 80))}
              itemHeight={80}
              className="items-virtualized"
            />
          ) : (
            <ul className="items-list" role="list">
              {items.map(item => (
                <li key={item.id} className="item" role="listitem">
                  <Link
                    to={`/items/${item.id}`}
                    className="item-link"
                    aria-describedby={`item-${item.id}-desc`}
                  >
                    <span className="item-name">{item.name}</span>
                    {item.description && (
                      <span
                        id={`item-${item.id}-desc`}
                        className="item-description"
                      >
                        {item.description}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          
          <Pagination
            pagination={pagination}
            onPageChange={handlePageChange}
            loading={loading}
          />
        </>
      )}

      {loading && items.length > 0 && (
        <div className="loading-overlay" aria-live="polite">
          Loading...
        </div>
      )}
    </main>
  );
}

export default Items;