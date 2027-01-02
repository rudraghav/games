import { ChevronLeft, ChevronRight, Columns2, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { Range, Select } from './Fields';
import { lightRigs, type LightRig } from './Softbox';
import './Inspection.css';

export function Comparison({
  value,
  set,
}: {
  value: number | null;
  set: (v: number | null) => void;
}) {
  const limit = (x: number) => set(Math.min(96, Math.max(4, Math.round(x))));
  return (
    <>
      <button
        className="compare-toggle"
        aria-pressed={value !== null}
        onClick={() => set(value === null ? 50 : null)}
        title="Compare with factory specification"
      >
        <Columns2 size={16} /> Compare
      </button>
      {value !== null && (
        <div className="wipe" style={{ left: value + '%' }}>
          <div
            className="wipe-thumb"
            role="slider"
            tabIndex={0}
            aria-label="Factory comparison"
            aria-valuemin={4}
            aria-valuemax={96}
            aria-valuenow={value}
            aria-valuetext={value + '% stock'}
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.focus();
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const box = e.currentTarget.closest('.scene')!.getBoundingClientRect();
              limit(((e.clientX - box.left) * 100) / box.width);
            }}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 10 : 2;
              const target: Record<string, number> = {
                ArrowLeft: value - step,
                ArrowRight: value + step,
                Home: 4,
                End: 96,
              };
              if (e.key === 'Escape') set(null);
              else if (Object.hasOwn(target, e.key)) {
                e.preventDefault();
                limit(target[e.key]);
              }
            }}
          >
            {value > 20 && <span>Stock</span>}
            <i>
              <ChevronLeft />
              <ChevronRight />
            </i>
            {value < 80 && <span>Build</span>}
          </div>
        </div>
      )}
    </>
  );
}

export const neutralPhoto = {
  tone: 'Filmic' as 'Filmic' | 'Neutral',
  exposure: 0,
  rotation: 0,
  zoom: 100,
  lightRig: 'As set' as LightRig | 'As set',
  backdrop: 'My garage',
};
export type PhotoSettings = typeof neutralPhoto;
export function PhotoTools({
  value,
  set,
  garage,
}: {
  value: PhotoSettings;
  set: (v: PhotoSettings) => void;
  garage: boolean;
}) {
  const [open, toggle] = useState(false);
  const change = (patch: Partial<PhotoSettings>) => set({ ...value, ...patch });
  return (
    <div className="photo-adjust">
      <button className="compare-toggle" aria-expanded={open} onClick={() => toggle(!open)}>
        <SlidersHorizontal size={16} /> Camera
      </button>
      {open && (
        <div className="photo-controls">
          {!garage && (
            <Select
              label="Setting"
              options={['My garage', 'Studio', 'After dark']}
              value={value.backdrop}
              onChange={(backdrop) => change({ backdrop })}
            />
          )}
          <Select
            label="Light rig"
            options={['As set', ...lightRigs]}
            value={value.lightRig}
            onChange={(lightRig) => change({ lightRig })}
          />
          <Select
            label="Tone mapping"
            options={['Filmic', 'Neutral']}
            value={value.tone}
            onChange={(tone) => change({ tone })}
          />
          <Range
            label="Exposure"
            value={value.exposure}
            min={-2}
            max={2}
            step={0.1}
            unit=" EV"
            onChange={(exposure) => change({ exposure })}
          />
          <Range
            label="Reflection angle"
            value={value.rotation}
            min={-180}
            max={180}
            unit="°"
            onChange={(rotation) => change({ rotation })}
          />
          <Range
            label="Zoom"
            value={value.zoom}
            min={75}
            max={200}
            unit="%"
            onChange={(zoom) => change({ zoom })}
          />
          <button className="action" onClick={() => set(neutralPhoto)}>
            <RotateCcw size={14} />
            Reset camera settings
          </button>
        </div>
      )}
    </div>
  );
}
