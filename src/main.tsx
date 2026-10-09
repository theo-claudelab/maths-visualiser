import { MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'katex/dist/katex.min.css';
import './index.css';
import App from './App';
import { SPRING } from './core/ui/motion';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Anything that moves without its own timing uses the app's gently bouncy spring */}
    <MotionConfig transition={SPRING} reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>,
);
