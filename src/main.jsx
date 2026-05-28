import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

window.addEventListener('beforeprint', () => {
  const htmlEl = document.documentElement;
  if (htmlEl.classList.contains('dark')) {
    htmlEl.classList.remove('dark');
    window.__wasDarkBeforePrint = true;
  }

  const receipt = document.getElementById('printable-receipt');
  if (receipt) {
    let mount = document.getElementById('print-mount');
    if (!mount) {
      mount = document.createElement('div');
      mount.id = 'print-mount';
      document.body.appendChild(mount);
    }

    mount.innerHTML = '';

    const clone = receipt.cloneNode(true);
    clone.removeAttribute('id');
    clone.classList.add('format-thermal');

    const forceBlackOnWhite = (el) => {
      if (el.nodeType !== 1) return;
      el.style.color = '#000000';
      el.style.backgroundColor = 'transparent';
      el.style.textShadow = 'none';
      el.style.boxShadow = 'none';
      el.style.borderColor = '#000000';
      el.style.fontFamily = "Consolas, Monaco, 'Courier New', Courier, monospace";
      el.style.webkitPrintColorAdjust = 'exact';
      el.style.printColorAdjust = 'exact';
      el.style.letterSpacing = 'normal';
      el.style.overflowWrap = 'break-word';
      el.style.wordBreak = 'break-word';
      el.style.maxWidth = '100%';
      el.style.boxSizing = 'border-box';
      if (el.tagName === 'IMG') {
        el.style.filter = 'grayscale(100%) contrast(300%)';
      }
      for (let i = 0; i < el.children.length; i++) {
        forceBlackOnWhite(el.children[i]);
      }
    };

    clone.style.backgroundColor = '#ffffff';
    clone.style.padding = '2mm';
    forceBlackOnWhite(clone);
    mount.appendChild(clone);
  }
});

window.addEventListener('afterprint', () => {
  if (window.__wasDarkBeforePrint) {
    document.documentElement.classList.add('dark');
    delete window.__wasDarkBeforePrint;
  }
  const mount = document.getElementById('print-mount');
  if (mount) {
    mount.innerHTML = '';
  }
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
