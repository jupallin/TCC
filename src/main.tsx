import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { BrowserRouter } from 'react-router-dom';
import { VoiceProvider } from './contexts/VoiceContext.tsx'; // <-- Importe o provedor

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      {/* O VoiceProvider envolve o App inteiro */}
      <VoiceProvider>
        <App />
      </VoiceProvider>
    </BrowserRouter>
  </React.StrictMode>,
);