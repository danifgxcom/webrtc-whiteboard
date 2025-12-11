import React from 'react';
import ReactDOM from 'react-dom/client';
import AppWithProviders from './AppWithProviders.tsx';
import './themes.css';
import './App.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  // Temporarily disable StrictMode to prevent WebSocket reconnection noise in dev
  // <React.StrictMode>
    <AppWithProviders />
  // </React.StrictMode>
);
