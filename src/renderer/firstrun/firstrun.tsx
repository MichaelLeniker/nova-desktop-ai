import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { FirstRunApp } from './FirstRunApp';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <FirstRunApp />
    </StrictMode>,
  );
}