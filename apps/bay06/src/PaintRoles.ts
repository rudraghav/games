import { bindDiabloDetail } from './DiabloDetail';
import { bindSupraGlass } from './SupraGlass';
import { bindSupraPanels } from './SupraPanels';
import { bindSilviaPanels } from './SilviaPanels';
import { bindSecPanels } from './SecPanels';
import { fitMissingGlass } from './ReplacementGlass';
import { separateRangerLiner } from './RangerLiner';
import { bindHumveeGrille } from './HumveeGrille';
import { splitReviewedParts } from './FactorySpoiler';
import labels from './paintRoles.json';
import { Mesh, type Group } from 'three';

// This export uses symmetric pivot positions but the entire wheel pack
// sits 90 mm left of its pivots. Restore the axes without moving the
// original rubber, spokes or brakes in car space.
function centrePrototypeWheels(scene: Group) {
  const hubs = ['fl', 'fr', 'rl', 'rr'].map((key) => scene.getObjectByName('wheel_' + key));
  const insert = scene.getObjectByName('tire_11');
  if (
    !(insert instanceof Mesh) ||
    insert.parent !== hubs[3] ||
    insert.geometry.attributes.position.count !== 8
  )
    return;
  for (const [i, key] of ['tire_3', 'tire_30', 'tire_32', 'tire_34'].entries()) {
    const hub = hubs[i];
    const shell = hub?.getObjectByName(key);
    if (
      !hub ||
      hub.parent !== scene ||
      !(shell instanceof Mesh) ||
      shell.parent !== hub ||
      shell.geometry.attributes.position.count !== 384 ||
      Math.abs(shell.position.z) > 0.001
    )
      return;
  }
  // This flat insert is behind the right rear tyre, fixed to the car.
  scene.attach(insert);
  insert.name = 'rear_duct_insert';
  for (const hub of hubs) {
    if (!hub) continue;
    hub.position.z -= 0.09;
    for (const part of hub.children) part.position.z += 0.09;
  }
}

// Imported rigs can label main outer panels as trim. Promote reviewed node
// names on the loaded scene before capturing local coordinates and before
// any clones, decals, panel cutting or surface sampling.
const overrides: Record<string, string[]> = labels;
export function bindPanels(scene: Group, id: string) {
  if (id === 'lamdiablosv') bindDiabloDetail(scene);
  if (id === 'toyogrsupraa90' && bindSupraGlass(scene)) bindSupraPanels(scene);
  if (id === 'nisssilvias13') bindSilviaPanels(scene);
  if (id === 'merc560secclassic') bindSecPanels(scene);
  fitMissingGlass(scene, id);
  // This continuous greenhouse crosses both pillars without a material
  // seam. Isolate the four runs along its original longitudinal strips
  // before UVs are assigned so no triangle interpolates across two films.
  if (id === 'dmi850')
    splitReviewedParts(scene, [
      [
        'glass_windows',
        634,
        1144,
        842487387,
        {
          glass_rear: [
            214, 242, 335, 365, 460, 484, 582, 606, 704, 728, 826, 850, 948, 972, 1070, 1094,
          ],
          glass_left: [
            98, 142, 242, 264, 365, 385, 484, 508, 606, 630, 728, 752, 850, 874, 972, 996, 1094,
            1118,
          ],
          glass_right: [
            6, 50, 192, 214, 315, 335, 436, 460, 558, 582, 680, 704, 802, 826, 924, 948, 1046, 1070,
          ],
        },
      ],
    ]);
  // The Twizy has open sides and a screen that extends beyond its short
  // quarter panels. Use the artist's actual screen for the front film.
  if (id === 'twizy') {
    const screen = scene.getObjectByName('glass_windshield');
    if (screen instanceof Mesh && screen.geometry.attributes.position.count === 618)
      screen.name = 'glass_front';
  }
  // Alternating outer tyre sectors on this S2000 were exported as chrome.
  // Keep the separate 220 mm alloy, and retire all rubber on a tyre swap.
  if (id === 'honds2000standard') {
    for (const [key, count] of [
      ['rim_8', 120],
      ['rim_11', 96],
      ['rim_14', 120],
      ['rim_17', 96],
    ] as const) {
      const part = scene.getObjectByName(key);
      if (part instanceof Mesh && part.geometry.attributes.position.count === count)
        part.name = 'tire_sidewall_' + key;
    }
  }
  if (separateRangerLiner(scene, id)) {
    // The two open cabs have a roll cage in place of door skins.
    const cage = scene.getObjectByName('trim_cage');
    if (cage instanceof Mesh) cage.name = 'body_cage';
    return;
  }
  if (id === 'hmmwv') {
    bindHumveeGrille(scene);
    return;
  }
  // In the 2006 right front pane, one tiny triangle under the top
  // weatherstrip faces inwards. Keep front-face glazing and flip just
  // its two indices in the decoded copy before making any car clones.
  if (id === 'lotusseven') {
    // The two bonnet vents use the same texture as the nose insert.
    splitReviewedParts(scene, [['trim_21', 410, 388, 104419279, { grill_seven: [278, 386] }]]);
    return;
  }
  if (id === 'f250') {
    const pane = scene.getObjectByName('glass_sides');
    if (pane instanceof Mesh) {
      const geometry = pane.geometry;
      const index = geometry.index;
      if (
        index?.count === 50100 &&
        geometry.attributes.position.count === 8674 &&
        index.getX(16356) === 2864 &&
        index.getX(16357) === 2865 &&
        index.getX(16358) === 2866
      ) {
        const fixed = index.clone();
        fixed.setX(16357, 2866);
        fixed.setX(16358, 2865);
        geometry.setIndex(fixed);
      }
    }
  }
  // The housings are islands in the doors. The flat reflectors share
  // plating with the grille and the F10 repeaters share window glass.
  // Compact each separately so a mirror swap leaves the doors intact.
  if (id === 'cmu000680') {
    splitReviewedParts(scene, [
      ['body_23', 4464, 6939, 4050871480, { mirror_housing: [390, 558, 948, 1116] }],
      ['chrome_8', 793, 1049, 3088870061, { mirror_glass: [0, 58] }],
    ]);
    return;
  }
  if (id === 'cmu000759') {
    splitReviewedParts(scene, [
      ['body_30', 6645, 11557, 2256743822, { mirror_housing_l: [2369, 2596, 11552, 11553] }],
      ['body_31', 3490, 6024, 3717385711, { mirror_housing_r: [2369, 2596, 6019, 6020] }],
      ['chrome_12', 2604, 3792, 4239633598, { mirror_glass_l: [384, 401] }],
      ['chrome_35', 2155, 3082, 467566925, { mirror_glass_r: [384, 401] }],
      [
        'glass_33',
        681,
        954,
        2937864956,
        { mirror_glass_indicator: [373, 503, 728, 858, 951, 953] },
      ],
    ]);
    return;
  }
  // GT-One. The two recessed side intake walls share a casting with
  // the floor and cabin. Isolate just the walls for skirt fitting and
  // cutting. The reviewed split refuses any changed index layout.
  if (id === 'toyogt-onets020') {
    centrePrototypeWheels(scene);
    splitReviewedParts(scene, [
      [
        'interior_1',
        946,
        608,
        807268052,
        {
          trim_side_intakes: [248, 249, 361, 377, 423, 425, 456, 468, 470, 472, 494, 496, 578, 581],
        },
      ],
    ]);
    return;
  }
  // Nissan T32. The upper grille and its paired lower corner vents
  // share one material. Split the indexed casting once on the source.
  if (id === 'nisrogue20') {
    splitReviewedParts(scene, [
      ['grill_front', 4107, 7481, 2060201218, { grill_upper: [390, 3673] }],
    ]);
    return;
  }
  if (!Object.hasOwn(overrides, id)) return;
  const targets = new Set(overrides[id]);
  scene.traverse((node) => {
    if (targets.has(node.name)) node.name = 'body_' + node.name;
  });
}
