import { z } from 'zod';
import { lightRigs } from './Softbox';
import { freshRoom, type Layout } from './model';
import { roomPreset, type RoomProp } from './room';

// Match the server's saved room contract, including older values outside
// today's slider ranges. Rendering and placement have their own limits.
const color = z.string().regex(/^#[a-f0-9]{6}$/i);
const coordinate = z.number().min(-10).max(10);
const spot = z.object({ x: coordinate, z: coordinate, rotation: z.number().min(-1000).max(1000) });
const object = spot.extend({
  id: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/),
  kind: z.enum(['toolbox', 'tyres', 'workbench', 'lift', 'sign', 'lamp', 'cabinet']),
  color,
});
const surface = color.optional().catch(undefined);
const percentage = z.number().int().min(0).max(100).optional().catch(undefined);
const room = z.object({
  preset: z.enum(['workshop', 'studio', 'night']).catch('workshop'),
  floor: surface,
  lightRig: z.enum(lightRigs).catch('Original'),
  lightAngle: z.number().int().min(-180).max(180).catch(0),
  reflection: percentage,
  reflectionBlur: percentage,
  wall: surface,
  light: surface,
  intensity: z.number().min(0).max(10).optional().catch(undefined),
  props: z.unknown().optional(),
});
const layout = z.object({
  room: room.optional().catch(undefined),
  display: z.unknown().optional(),
  carIds: z.unknown().optional(),
});
const carId = z.guid().catch('');

function objects(data: unknown[]): RoomProp[] {
  const seen = new Set<string>();
  const props: RoomProp[] = [];
  for (const value of data.slice(0, 40)) {
    const parsed = object.safeParse(value);
    if (!parsed.success || seen.has(parsed.data.id)) continue;
    seen.add(parsed.data.id);
    props.push(parsed.data);
  }
  return props;
}

export function readLayout(body: unknown): Layout {
  const result = freshRoom();
  const saved = layout.safeParse(body);
  if (!saved.success) return result;
  const { room, carIds, display } = saved.data;
  if (room) {
    const preset = roomPreset(room.preset);
    result.room = {
      preset: room.preset,
      floor: room.floor ?? preset.floor,
      lightRig: room.lightRig,
      lightAngle: room.lightAngle,
      reflection: room.reflection ?? preset.reflection,
      reflectionBlur: room.reflectionBlur ?? preset.reflectionBlur,
      wall: room.wall ?? preset.wall,
      light: room.light ?? preset.light,
      intensity: room.intensity ?? preset.intensity,
      props: Array.isArray(room.props) ? objects(room.props) : preset.props,
    };
  }
  // Keep the slots lined up when a private car was omitted or an old
  // design has fewer than three placements.
  if (Array.isArray(carIds)) result.carIds = result.carIds.map((_, i) => carId.parse(carIds[i]));
  if (Array.isArray(display))
    result.display = result.display.map(
      (fallback, i) => spot.safeParse(display[i]).data ?? fallback,
    );
  return result;
}
