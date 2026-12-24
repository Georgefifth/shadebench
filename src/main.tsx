import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/chivo/600.css';
import '@fontsource/chivo/700.css';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '../design/tokens.css';
import './styles.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
