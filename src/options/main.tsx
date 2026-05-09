import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/tokens.css';
import '../styles/global.css';
import { loadAccent, watchAccent } from '../lib/theme';
import { Options } from './Options';

void loadAccent();
watchAccent();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Options />
  </StrictMode>,
);
