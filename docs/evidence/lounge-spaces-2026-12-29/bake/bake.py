"""Bake the light on a room's floor: moonlight, sky and lanterns, with real shadows.

blender --background --factory-startup --python bake.py -- occluders.json out.png [samples]

The floor is plain white, so the picture holds light only. It is stored at half strength: 0.5
is open moonlit ground, darker is shade, brighter is near a lantern. World units are metres.
"""
import json
import math
import sys

import bpy
import numpy as np

source, out, *rest = sys.argv[sys.argv.index("--") + 1:]
samples = int(rest[0]) if rest else 512
data = json.load(open(source))
WIDTH, DEPTH, SCALE = 36, 24, 32

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = samples
scene.cycles.max_bounces = 2
scene.view_settings.view_transform = "Raw"


def material(name, value):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (value, value, value, 1)
    shader.inputs["Roughness"].default_value = 1
    shader.inputs["Specular IOR Level"].default_value = 0
    return mat


# three.js is y up and z south. Blender is z up and y north.
points = np.array(data["positions"]).reshape(-1, 3)
triangles = np.array(data["faces"]).reshape(-1, 3)
mesh = bpy.data.meshes.new("standing")
mesh.from_pydata([(x, -z, y) for x, y, z in points], [], triangles.tolist())
standing = bpy.data.objects.new("standing", mesh)
standing.data.materials.append(material("dark", 0.12))
scene.collection.objects.link(standing)

bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0.004))
floor = bpy.context.object
floor.scale = (WIDTH, DEPTH, 1)
white = material("white", 1)
floor.data.materials.append(white)

world = bpy.data.worlds.new("sky")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.80, 0.94, 1.0, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.62


def lamp(kind, name, colour, energy, location=(0, 0, 0)):
    light = bpy.data.lights.new(name, kind)
    light.color = colour
    light.energy = energy
    item = bpy.data.objects.new(name, light)
    item.location = location
    scene.collection.objects.link(item)
    return light, item


# The moon stands where the room's painted shading already puts the light: high in the south-west.
sun, item = lamp("SUN", "moon", (0.92, 0.97, 1.0), 1.55)
sun.angle = math.radians(3.5)
toward = np.array([-0.50, -0.42, 0.80])  # x, north, up
item.rotation_mode = "QUATERNION"
from mathutils import Vector  # noqa: E402  (only exists inside Blender)

item.rotation_quaternion = Vector(toward).to_track_quat("Z", "Y")
for i, p in enumerate(data["lamps"]):
    light, _ = lamp("POINT", f"lantern {i}", (1.0, 0.62, 0.27), 15, (p["x"], -p["z"], 0.86))
    light.shadow_soft_size = 0.1
light, _ = lamp("POINT", "paper moon", (1.0, 0.88, 0.62), 26, (data["moon"]["x"], -data["moon"]["z"], 1.5))
light.shadow_soft_size = 0.5

image = bpy.data.images.new("light", WIDTH * SCALE, DEPTH * SCALE, float_buffer=True)
image.colorspace_settings.name = "Non-Color"
node = white.node_tree.nodes.new("ShaderNodeTexImage")
node.image = image
white.node_tree.nodes.active = node
for other in scene.objects:
    other.select_set(other == floor)
bpy.context.view_layer.objects.active = floor
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=0)

light = np.array(image.pixels[:], dtype=np.float32).reshape(DEPTH * SCALE, WIDTH * SCALE, 4)[..., :3]
# Open ground, by the brightest part of the plain moonlight, becomes exactly one.
open_ground = np.percentile(light, 60, axis=(0, 1))
light = light / open_ground.mean()
print("open ground", open_ground, "min", light.min(), "max", light.max())
# Quiet the grain with a small binomial blur; shadows are already soft.
for _ in range(2):
    for axis in (0, 1):
        light = (np.roll(light, 1, axis) + 2 * light + np.roll(light, -1, axis)) / 4
# Shade is never black at night: it keeps a little cool sky.
light = np.array([0.24, 0.30, 0.37], dtype=np.float32) + 0.72 * light
pixels = np.ones((DEPTH * SCALE, WIDTH * SCALE, 4), dtype=np.float32)
pixels[..., :3] = np.clip(light * 0.5, 0, 1)
result = bpy.data.images.new("result", WIDTH * SCALE, DEPTH * SCALE)
result.colorspace_settings.name = "Non-Color"
result.pixels = pixels.ravel()
result.filepath_raw = out
result.file_format = "PNG"
result.save()
