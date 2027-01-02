import { expect, it } from 'vitest';
import { adaptiveScale } from './frame-budget';

const SCALES = [1, 0.8, 0.6];
/** Draws frames of one length and lists each new scale. */
function draw(picture: ReturnType<typeof adaptiveScale>, ms: number, frames: number) {
  const changes: number[] = [];
  for (let i = 0; i < frames; i++) if (picture.sample(ms)) changes.push(picture.scale);
  return changes;
}

it('starts sharp and stays there on a 60 Hz or a 50 Hz screen', () => {
  for (const ms of [1000 / 60, 20]) {
    const picture = adaptiveScale(SCALES);
    expect(draw(picture, ms, 2000)).toEqual([]);
    expect(picture.scale).toBe(1);
  }
});

it('steps down while frames run late and stops at the last scale', () => {
  const picture = adaptiveScale(SCALES);
  expect(draw(picture, 30, 2000)).toEqual([0.8, 0.6]);
  expect(picture.scale).toBe(0.6);
});

it('drops a step within sixteen very slow frames, and not for one stall', () => {
  const picture = adaptiveScale(SCALES);
  expect(draw(picture, 400, 1)).toEqual([]);
  expect(draw(picture, 16, 400)).toEqual([]);
  expect(draw(picture, 60, 16)).toEqual([0.8]);
});

it('steps back up when there is room, and does not retry a step that was too much', () => {
  const picture = adaptiveScale(SCALES);
  draw(picture, 60, 32);
  expect(picture.scale).toBe(0.6);
  expect(draw(picture, 16, 360)).toEqual([0.8]);
  expect(draw(picture, 60, 16)).toEqual([0.6]);
  expect(draw(picture, 16, 3600)).toEqual([]);
  expect(picture.scale).toBe(0.6);
});

it('returns to full sharpness after one slow spell that follows a smooth start', () => {
  const picture = adaptiveScale(SCALES);
  draw(picture, 16, 400);
  draw(picture, 60, 16);
  expect(picture.scale).toBe(0.8);
  draw(picture, 16, 400);
  expect(picture.scale).toBe(1);
});
