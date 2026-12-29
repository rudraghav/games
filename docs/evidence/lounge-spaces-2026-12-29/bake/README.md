# Ground light bakes

Moonlight, sky and lantern light on a room's floor, with real shadows from the room's own geometry.
Made in Blender 5.2.3 LTS (Cycles) with the scripts here. No outside model, texture or picture is used.

1. Bundle `occluders.ts` with the web app's `@` alias (any bundler) and run it with an output path.
   It writes the room's standing geometry as JSON, without the lanterns, which become the lights.
2. `blender --background --factory-startup --python bake.py -- room.json light.png 256`
3. Save as WebP, quality 80: `sharp('light.png').webp({ quality: 80, effort: 6 })`.

The picture stores light at half strength, so 0.5 is open ground. `room-ground.ts` doubles it. A room
still works without its picture: the floor is then evenly lit.
Bake again after moving anything that stands on the floor.
