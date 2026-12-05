import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { FontsProvider } from './hooks/useFonts';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FontsProvider>
      <App />
    </FontsProvider>
  </StrictMode>,
);
