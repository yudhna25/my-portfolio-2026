import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { WATER_LEVEL } from './view';

const TRAIL_GAP = 0.9; // metres of travel between two pointer ripples

/** Calls `ripple(x, z, strength)` where the pointer brushes or presses the water. */
export function usePointerRipples(lensRef, ripple, frozen) {
  const canvas = useThree(state => state.gl.domElement);
  useEffect(() => {
    if (frozen) return undefined;
    const point = new Vector3(), last = new Vector3(1e3, 0, 1e3);
    const onWater = (event) => {
      const box = canvas.getBoundingClientRect(), lens = lensRef.current;
      point.set((event.clientX - box.left) / box.width * 2 - 1, 1 - (event.clientY - box.top) / box.height * 2, 0.5).unproject(lens).sub(lens.position);
      if (point.y > -0.001) return false;
      point.multiplyScalar((WATER_LEVEL - lens.position.y) / point.y).add(lens.position);
      return true;
    };
    const move = (event) => {
      if (!onWater(event) || point.distanceTo(last) < TRAIL_GAP) return;
      last.copy(point);
      ripple(point.x, point.z, 0.45);
    };
    const press = (event) => { if (onWater(event)) ripple(point.x, point.z, 1.6); };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', press, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', press);
    };
  }, [canvas, lensRef, frozen, ripple]);
}
