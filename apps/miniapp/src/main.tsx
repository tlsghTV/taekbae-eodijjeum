import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { TDSMobileAITProvider } from '@toss/tds-mobile-ait';
import './index.css';
import App from './App.tsx';
import { watchSafeTop } from './lib/safeTop.ts';
import { preventZoom } from './lib/noZoom.ts';
import { watchKeyboard } from './lib/keyboard.ts';

watchSafeTop();
preventZoom();
watchKeyboard();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TDSMobileAITProvider>
      <App />
    </TDSMobileAITProvider>
  </StrictMode>,
);
