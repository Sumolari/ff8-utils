import { useEffect } from 'preact/hooks';

const CONTROLS = 'a, button, input, label, select, summary';
/** In pixels. The pointer can move a little in a usual click. */
const CLICK_DISTANCE = 5;

const hasSelection = () => getSelection()?.isCollapsed === false;

/** The rows of the lists react to a click, but not to the end of the movement that selects their text. */
export const useTextSelection = () =>
  useEffect(() => {
    let start = { x: 0, y: 0 };
    const onPointerDown = ({ clientX: x, clientY: y }: PointerEvent) => {
      start = { x, y };
    };
    const onClick = (event: MouseEvent) => {
      const { target, clientX, clientY } = event;
      if (!(target instanceof Element) || target.closest(CONTROLS)) return;
      const distance = Math.hypot(clientX - start.x, clientY - start.y);
      if (distance > CLICK_DISTANCE && hasSelection()) event.stopPropagation();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('click', onClick, true);
    };
  }, []);
