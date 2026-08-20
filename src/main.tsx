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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
