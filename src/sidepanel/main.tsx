import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/tokens.css';
import '../styles/global.css';
import { Popup } from '../components/Popup';
import { loadAccent, watchAccent } from '../lib/theme';

void loadAccent();
watchAccent();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Popup />
  </StrictMode>,
);
