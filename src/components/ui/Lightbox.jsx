import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ScrollSmoother } from '@/hooks/useGSAPSetup';
import '@/styles/lightbox.css';

const FOCUSABLE = 'a[href], button:not([disabled])';

// A picture held up against the dark. Native modal dialog: Escape and a click outside the
// picture close it, focus stays inside while open and returns to the control that opened it.
// Keep it mounted and flip `open`, so the picture stays in place while it fades away.
export function Lightbox({ open, onClose, image, alt, caption, closeLabel, children }) {
  const dialog = useRef(null);

  useEffect(() => {
    const panel = dialog.current;
    if (!open) return;
    const trigger = document.activeElement;
    const smoother = ScrollSmoother.get();
    const wasPaused = smoother?.paused();
    const root = document.documentElement;
    const hadLock = root.classList.contains('lightbox-open');
    root.classList.add('lightbox-open');
    panel.showModal();
    smoother?.paused(true);
    return () => {
      panel.close();
      if (!hadLock) root.classList.remove('lightbox-open');
      if (smoother && smoother === ScrollSmoother.get()) smoother.paused(wasPaused);
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [open]);

  const onKeyDown = event => {
    // The page's own keys (chapter numbers, Tab flights) rest while the picture is up.
    event.stopPropagation();
    if (event.key !== 'Tab') return;
    const controls = [...dialog.current.querySelectorAll(FOCUSABLE)];
    const edge = event.shiftKey ? controls[0] : controls.at(-1);
    if (document.activeElement !== edge && controls.includes(document.activeElement)) return;
    event.preventDefault();
    (event.shiftKey ? controls.at(-1) : controls[0])?.focus();
  };

  return createPortal(
    <dialog ref={dialog} aria-label={caption} className="lightbox" onKeyDown={onKeyDown}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (!event.target.closest('img, a, button, figcaption')) onClose(); }}>
      {image && <figure className="lightbox-figure">
        <img src={image.src} width={image.width} height={image.height} alt={alt} className="lightbox-image" />
        <figcaption className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1 font-body text-base text-white/85">
          <span>{caption}</span>
          <span className="flex flex-wrap items-center gap-x-6">
            {children}
            <button type="button" onClick={onClose} className="inline-flex min-h-11 min-w-11 items-center font-mono text-sm text-white underline decoration-white/40 underline-offset-4 hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">{closeLabel}</button>
          </span>
        </figcaption>
      </figure>}
    </dialog>, document.body);
}

export default Lightbox;
