import React from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import Items from './Items';
import ItemDetail from './ItemDetail';
import { DataProvider } from '../state/DataContext';
import './App.css';

function App() {
  return (
    <DataProvider>
      <div className="app">
        <nav className="app-nav">
          <div className="nav-container">
            <Link to="/" className="nav-brand">
              📦 Store
            </Link>
            <span className="nav-subtitle">Product Catalog</span>
          </div>
        </nav>

        <main className="app-main">
          <Routes>
            <Route path="/" element={<Items />} />
            <Route path="/items/:id" element={<ItemDetail />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>

        <footer className="app-footer">
          <p>&copy; 2024 Store. All rights reserved.</p>
        </footer>
      </div>
    </DataProvider>
  );
}

/**
 * 404 Not Found page
 */
function NotFound() {
  return (
    <div className="not-found-page">
      <h1>404 - Page Not Found</h1>
      <p>The page you're looking for doesn't exist.</p>
      <Link to="/" className="home-link">
        ← Back to Home
      </Link>
    </div>
  );
}

export default App;