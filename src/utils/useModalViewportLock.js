import { useLayoutEffect } from 'react';

let activeLocks = 0;
let lockedScrollY = 0;
let previousState = null;

const BODY_STYLE_PROPERTIES = [
  'position',
  'top',
  'left',
  'right',
  'width',
  'overflow',
  'touch-action',
  'overscroll-behavior'
];

const readStyle = (element, property) => element.style.getPropertyValue(property);

const restoreStyle = (element, property, value) => {
  if (value) {
    element.style.setProperty(property, value);
  } else {
    element.style.removeProperty(property);
  }
};

const updateViewportHeight = () => {
  const viewportHeight = window.visualViewport?.height || window.innerHeight;
  document.documentElement.style.setProperty(
    '--app-viewport-height',
    `${Math.round(viewportHeight)}px`
  );
};

const lockViewport = () => {
  const { body, documentElement } = document;

  if (activeLocks === 0) {
    lockedScrollY = window.scrollY || window.pageYOffset || 0;
    previousState = {
      bodyStyles: Object.fromEntries(
        BODY_STYLE_PROPERTIES.map(property => [property, readStyle(body, property)])
      ),
      htmlOverscrollBehavior: readStyle(documentElement, 'overscroll-behavior'),
      bodyHadModalClass: body.classList.contains('modal-open'),
      htmlHadModalClass: documentElement.classList.contains('modal-open'),
      viewportHeight: readStyle(documentElement, '--app-viewport-height')
    };

    body.classList.add('modal-open');
    documentElement.classList.add('modal-open');
    body.style.setProperty('position', 'fixed');
    body.style.setProperty('top', `-${lockedScrollY}px`);
    body.style.setProperty('left', '0');
    body.style.setProperty('right', '0');
    body.style.setProperty('width', '100%');
    body.style.setProperty('overflow', 'hidden');
    body.style.setProperty('touch-action', 'none');
    body.style.setProperty('overscroll-behavior', 'none');
    documentElement.style.setProperty('overscroll-behavior', 'none');
  }

  activeLocks += 1;
  updateViewportHeight();
};

const unlockViewport = () => {
  activeLocks = Math.max(0, activeLocks - 1);
  if (activeLocks > 0 || !previousState) return;

  const { body, documentElement } = document;

  BODY_STYLE_PROPERTIES.forEach(property => {
    restoreStyle(body, property, previousState.bodyStyles[property]);
  });
  restoreStyle(documentElement, 'overscroll-behavior', previousState.htmlOverscrollBehavior);
  restoreStyle(documentElement, '--app-viewport-height', previousState.viewportHeight);

  if (!previousState.bodyHadModalClass) body.classList.remove('modal-open');
  if (!previousState.htmlHadModalClass) documentElement.classList.remove('modal-open');

  window.scrollTo(0, lockedScrollY);
  previousState = null;
};

/**
 * Locks document scrolling while a form/dialog is open and keeps its height
 * aligned with the visual viewport when the mobile keyboard appears.
 */
export const useModalViewportLock = (isLocked) => {
  useLayoutEffect(() => {
    if (!isLocked) return undefined;

    lockViewport();

    const viewport = window.visualViewport;
    window.addEventListener('resize', updateViewportHeight);
    viewport?.addEventListener('resize', updateViewportHeight);

    return () => {
      window.removeEventListener('resize', updateViewportHeight);
      viewport?.removeEventListener('resize', updateViewportHeight);
      unlockViewport();
    };
  }, [isLocked]);
};
