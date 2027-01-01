import { LOCALE } from './core/region';
import { MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter/wght.css';
import './index.css';
import App from './App';
import { startInstall } from './core/install';
import { playIntro } from './core/ui/intro';
import { SPRING } from './core/ui/motion';

startInstall();
document.documentElement.lang = LOCALE;
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Anything that moves without its own timing uses the app's gently bouncy spring */}
    <MotionConfig transition={SPRING} reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>,
);
void playIntro();
// For anyone curious enough to open this
console.info('%c^syou', 'font: 600 28px system-ui; color: #06b6d4', '\nYou looked under the hood. Type “easter eggs” in the box: there are more.');
