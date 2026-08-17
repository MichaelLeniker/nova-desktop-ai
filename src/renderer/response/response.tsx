import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ResponseWindowApp } from './ResponseWindowApp';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <ResponseWindowApp />
    </StrictMode>,
  );
}