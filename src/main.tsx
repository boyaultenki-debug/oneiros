import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { browserStore, createLocalStorage } from './storage';
import { supabase } from './cloud/client';
import { AuthGate } from './cloud/AuthGate';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {supabase ? <AuthGate client={supabase} /> : <App storage={createLocalStorage(browserStore())} />}
  </StrictMode>,
);
