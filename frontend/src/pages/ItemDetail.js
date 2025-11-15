import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useData } from '../state/DataContext';
import './ItemDetail.css';

/**
 * Item detail page with memory leak prevention
 * Uses ref to track mount status and prevent setState after unmount
 */
function ItemDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { fetchItemById } = useData();
  
  const [item, setItem] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const isMountedRef = useRef(true);

  /**
   * Cleanup on unmount to prevent memory leaks
   */
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  /**
   * Fetch item details with memory leak prevention
   */
  useEffect(() => {
    const abortController = new AbortController();

    const loadItem = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const data = await fetchItemById(parseInt(id, 10));

        // Only update state if component is still mounted
        if (isMountedRef.current) {
          setItem(data);
        }
      } catch (err) {
        if (isMountedRef.current) {
          setError(err.message);
          setItem(null);
        }
      } finally {
        if (isMountedRef.current) {
          setIsLoading(false);
        }
      }
    };

    loadItem();

    return () => {
      abortController.abort();
    };
  }, [id, fetchItemById]);

  if (isLoading) {
    return (
      <div className="item-detail-container">
        <div className="loading-skeleton">
          <div className="skeleton-header" />
          <div className="skeleton-line" />
          <div className="skeleton-line" />
          <div className="skeleton-line" style={{ width: '60%' }} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="item-detail-container">
        <div className="error-state">
          <h2>Error</h2>
          <p>{error}</p>
          <Link to="/" className="back-button">
            ← Back to Items
          </Link>
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="item-detail-container">
        <div className="not-found-state">
          <h2>Item Not Found</h2>
          <p>The item you're looking for doesn't exist.</p>
          <Link to="/" className="back-button">
            ← Back to Items
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="item-detail-container">
      <Link to="/" className="back-link">
        ← Back to Items
      </Link>

      <div className="item-detail-card">
        <div className="item-header">
          <h1>{item.name}</h1>
          <div className="item-price">${item.price.toFixed(2)}</div>
        </div>

        <div className="item-details">
          <div className="detail-row">
            <span className="detail-label">Category:</span>
            <span className="detail-value">
              <span className="category-badge">{item.category}</span>
            </span>
          </div>

          <div className="detail-row">
            <span className="detail-label">Price:</span>
            <span className="detail-value currency">${item.price.toFixed(2)}</span>
          </div>

          {item.id && (
            <div className="detail-row">
              <span className="detail-label">Item ID:</span>
              <span className="detail-value">{item.id}</span>
            </div>
          )}
        </div>

        <div className="item-actions">
          <Link to="/" className="button button-primary">
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}

export default ItemDetail;