import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import gsap from 'gsap';
import App from './App';
import './index.css';

/**
 * NEXUS — Central de Operações e Inteligência
 * SIMULAÇÃO ACADÊMICA. Todos os dados são fictícios.
 */

// Em máquinas lentas o GSAP "segura" o relógio quando um quadro demora demais,
// e as sequências cinematográficas acabam travando no meio. Desligando o
// amortecimento, cada animação usa o tempo real e sempre chega ao fim.
gsap.ticker.lagSmoothing(0);

/**
 * O service worker guarda o site inteiro para funcionar sem rede — importante
 * porque o trabalho é apresentado numa feira. Fica fora do modo de
 * desenvolvimento, onde ele atrapalharia a recarga automática do Vite.
 */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => {
      /* sem service worker o site continua funcionando, só precisa de rede */
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
