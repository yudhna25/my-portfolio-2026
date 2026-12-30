import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useTranslation } from 'react-i18next';
import '@/index.css';
import { i18n } from '@/i18n/config';
import { TienPhuSky } from '@/3d/tienphu/TienPhuSky';
import { SpiritLake } from '@/3d/tienphu/SpiritLake';
import { SpiritDragon } from '@/3d/tienphu/dragon/SpiritDragon';
import { createOmen } from '@/3d/tienphu/dragon/flight';
import { SpiritEstate } from '@/3d/tienphu/estate/SpiritEstate';
import { aimLens, createTienPhuView, EYE, TARGET, VIEW_ASPECT } from '@/3d/tienphu/view';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useMediaQuery } from '@/3d/hooks/useMediaQuery';
import land from '@/assets/tien-phu-lab/tien-phu-land.webp';
import lakeMask from '@/assets/tien-phu-lab/tien-phu-lake.webp';
import vi from '@/i18n/locales/vi/lab.json';
import en from '@/i18n/locales/en/lab.json';
import { Vector4 } from 'three';

i18n.addResourceBundle('vi', 'lab', vi, true, true);
i18n.addResourceBundle('en', 'lab', en, true, true);

// ?at=12 holds the dragon's story at that second; ?crop=x,y,w,h leans in. Both are for checking frames.
const query = new URLSearchParams(window.location.search);
const MOMENT = query.has('at') ? Number(query.get('at')) : null;
const CROP = query.get('crop')?.split(',').map(Number);
// ?eye=x,y,z&look=x,y,z stands somewhere in the estate; ?flat shows the still picture of the land instead.
const PLACE = query.get('eye')?.split(',').map(Number) ?? EYE;
const LOOK = query.get('look')?.split(',').map(Number) ?? TARGET;
const FLAT = query.has('flat');

/** Crops the 16:9 scene to fill any window. A window too narrow for all of it can be dragged sideways. */
function Cover({ coverRef, lensRef }) {
  const size = useThree((state) => state.size);
  const canvas = useThree((state) => state.gl.domElement);
  const pan = useRef({ at: 0.3, to: 0.3 });

  useEffect(() => {
    let from = null;
    const down = (event) => { from = event.clientX; };
    const move = (event) => {
      if (from === null) return;
      const hidden = Math.max(1, canvas.clientHeight * VIEW_ASPECT - canvas.clientWidth);
      pan.current.to = Math.min(1, Math.max(0, pan.current.to - (event.clientX - from) / hidden));
      from = event.clientX;
    };
    const up = () => { from = null; };
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [canvas]);

  useFrame((_, delta) => {
    const aspect = size.width / size.height;
    pan.current.at += (pan.current.to - pan.current.at) * Math.min(1, delta * 6);
    if (CROP) coverRef.current.set(...CROP);
    else if (aspect < VIEW_ASPECT) {
      const w = aspect / VIEW_ASPECT;
      coverRef.current.set((1 - w) * pan.current.at, 0, w, 1);
    } else {
      coverRef.current.set(0, 0, 1, VIEW_ASPECT / aspect);
    }
    aimLens(lensRef.current, PLACE, LOOK, coverRef.current, size.width, size.height);
  }, -2);
  return null;
}

function Meter({ onSample }) {
  const count = useRef(0);
  const since = useRef(0);
  useFrame((_, delta) => {
    count.current += 1;
    since.current += delta;
    if (since.current < 1) return;
    onSample(Math.round(count.current / since.current));
    count.current = 0;
    since.current = 0;
  });
  return null;
}

export default function TienPhuLab() {
  const { t } = useTranslation('lab');
  const reduced = useReducedMotion();
  const small = useMediaQuery('(max-width: 900px)');
  const narrow = useMediaQuery('(max-aspect-ratio: 3/2)');
  const view = useMemo(() => createTienPhuView(), []);
  const skyRef = useRef(null);
  const coverRef = useRef(new Vector4(0, 0, 1, 1));
  const lensRef = useRef(null);
  lensRef.current ??= view.camera.clone();
  const omenRef = useRef(null);
  omenRef.current ??= createOmen(view);
  const [ready, setReady] = useState(false);
  const [fps, setFps] = useState(null);
  const [moment, setMoment] = useState(MOMENT);
  const onReady = useCallback(() => setReady(true), []);
  const onEstate = useCallback(ok => { document.body.dataset.estate = ok ? 'ready' : 'failed'; }, []);
  useEffect(() => { // steps the story frame by frame: dispatch a `moment` event with the second as detail
    const step = event => setMoment(event.detail);
    window.addEventListener('moment', step);
    return () => window.removeEventListener('moment', step);
  }, []);

  return (
    <main className="fixed inset-0 touch-none overflow-hidden bg-[#080A14] text-[#F1F2F4]">
      <h1 className="sr-only">{t('tienPhu.title')}</h1>
      <div className="absolute inset-0" role="img" aria-label={t('tienPhu.scene')}>
        <Canvas dpr={[1, 1.5]} gl={{ antialias: false, powerPreference: 'high-performance' }} flat linear>
          <Cover coverRef={coverRef} lensRef={lensRef} />
          <TienPhuSky view={view} skyRef={skyRef} lensRef={lensRef} width={small ? 1280 : 1920} height={small ? 720 : 1080} octaves={small ? 3 : 4} frozen={reduced} aurora={!FLAT} onReady={onReady} omenRef={omenRef} />
          {ready && !FLAT && <SpiritEstate view={view} skyRef={skyRef} lensRef={lensRef} omenRef={omenRef} frozen={reduced} onReady={onEstate} />}
          {ready && FLAT && <SpiritLake view={view} skyRef={skyRef} coverRef={coverRef} lensRef={lensRef} land={land} lakeMask={lakeMask} omenRef={omenRef} frozen={reduced} />}
          {ready && !reduced && <SpiritDragon view={view} lensRef={lensRef} omenRef={omenRef} at={moment} />}
          <Meter onSample={setFps} />
        </Canvas>
      </div>
      <div className="pointer-events-none absolute left-5 top-5 max-w-xs">
        <p className="text-base leading-relaxed" role="status">
          {!ready ? t('tienPhu.loading') : reduced ? t('tienPhu.still') : t(narrow ? 'tienPhu.introNarrow' : 'tienPhu.intro')}
        </p>
        {fps !== null && <p className="mt-1 text-sm">{t('tienPhu.fps', { value: fps })}</p>}
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<StrictMode><TienPhuLab /></StrictMode>);
