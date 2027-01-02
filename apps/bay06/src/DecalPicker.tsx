import { useLayoutEffect, useRef, useState } from 'react';
import { darkInk, decalCollections, decalTypes, usesDecalText } from './DecalArt';
import { Select } from './Fields';
import { artTypes, newLayer, type Layer } from './model';
import { drawLayer } from './vehicle';
import './Decal.css';

type Design = Layer['type'];
const added = new Set<Design>(decalTypes);
const groups: Record<string, Design[]> = {
  Originals: artTypes.filter((name) => !added.has(name)),
  ...Object.fromEntries(
    Object.entries(decalCollections).map(([group, art]) => [group, Object.keys(art) as Design[]]),
  ),
};
const sections = Object.keys(groups);

type Props = {
  value?: Design;
  onChange: (value: Design) => void;
  text?: string;
  color?: string;
};

function Thumbnail({ type, color, text }: Pick<Layer, 'type' | 'color' | 'text'>) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const { width, height } = ctx.canvas;
    const wide = ['Text', 'Checkers', 'Flames', 'Speed lines', 'Rays'].includes(type);
    const size = wide ? 12 : 21;
    ctx.save();
    ctx.clearRect(0, 0, width, height);
    // drawLayer positions side art in wrap coordinates. Centre its origin
    // in each sample and crop full-length stripes at the canvas edges.
    ctx.translate(width / 2 - 1024, height / 2 - 520);
    drawLayer(ctx, { ...newLayer(0), type, color, text, size }, false);
    ctx.restore();
  }, [color, type, text]);
  return <canvas aria-hidden="true" width={204} height={104} ref={canvas} />;
}

export function DecalPicker({ value, onChange, color = '#ffffff', text = '06' }: Props) {
  const selected = sections.find((s) => value && groups[s].includes(value)) ?? sections[0];
  const [browse, setBrowse] = useState({ value, group: selected });
  const group = browse.value === value ? browse.group : selected;
  return (
    <div className="decal-picker">
      <Select
        label="Design"
        options={sections}
        value={group}
        onChange={(group) => setBrowse({ value, group })}
      />
      <div
        className="choices decal-gallery"
        role="group"
        aria-label={group}
        data-dark-ink={darkInk(color)}
      >
        {groups[group].map((type) => (
          <button
            type="button"
            key={type}
            aria-pressed={value === undefined ? undefined : value === type}
            onClick={() => {
              setBrowse({ value: type, group });
              onChange(type);
            }}
          >
            <Thumbnail type={type} color={color} text={usesDecalText(type) ? text : ''} />
            {type}
          </button>
        ))}
      </div>
    </div>
  );
}
