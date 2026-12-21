import type { Matrix4 } from 'three';
import type { Rig } from './actors-rig';

type Style = 'wreath' | 'fin' | 'cans' | 'ears' | 'cap' | 'visor' | 'plume' | 'ice';
type Costume = { style: Style; coat: string; trim: string; inlay: string };
const look = (style: Style, coat: string, trim: string, inlay: string): Costume => ({
  style,
  coat,
  trim,
  inlay,
});

// Accents belong to a location. The attack colour, role silhouette, horns,
// spitter sacs and boss equipment remain consistent across destinations.
export const costumes: Record<string, Costume> = {
  wedding: look('wreath', '#762745', '#ff952c', '#e62d6d'),
  dubai: look('fin', '#2a5676', '#30dad9', '#427cb9'),
  bali: look('fin', '#355450', '#6aca84', '#ffc375'),
  moon: look('cans', '#633180', '#fd439b', '#62ffef'),
  tokyo: look('ears', '#5c3259', '#f7c0c8', '#ff3968'),
  paris: look('cap', '#602942', '#ae2d48', '#f6c470'),
  rome: look('wreath', '#6b3531', '#dcac5d', '#9b6a2f'),
  london: look('cap', '#29324d', '#252846', '#de5051'),
  venice: look('fin', '#33606b', '#f1c77c', '#16acaf'),
  depot: look('cap', '#284554', '#495969', '#e9ae44'),
  seoul: look('cans', '#512e77', '#9c7beb', '#ff6bb8'),
  miami: look('visor', '#6b3566', '#ee5693', '#94e8ea'),
  cairo: look('plume', '#573444', '#efae38', '#398ca8'),
  rio: look('plume', '#286048', '#a5d337', '#ffaa38'),
  manhattan: look('cap', '#353950', '#d48c24', '#fff0ba'),
  santorini: look('visor', '#2a3f76', '#f0f0e6', '#5298df'),
  jaipur: look('plume', '#682e50', '#21b3ac', '#ecbb4c'),
  reykjavik: look('ice', '#384a76', '#87ddff', '#baacf9'),
  sydney: look('fin', '#3d4077', '#ed7659', '#fbe5bc'),
  charminar: look('plume', '#633349', '#efb052', '#2cc49a'),
  bangkok: look('cap', '#285762', '#efb562', '#f26783'),
  vegas: look('plume', '#54263f', '#ff5896', '#ffce63'),
  antarctica: look('ice', '#38597a', '#b1f5f8', '#ef7035'),
  filmcity: look('visor', '#58352f', '#e39c38', '#ead4bf'),
  singapore: look('wreath', '#245850', '#b772d4', '#8bf4c0'),
  berlin: look('cans', '#312d40', '#e63a43', '#a092ba'),
  kyoto: look('ears', '#4d3952', '#ffdfb6', '#e55d36'),
  mexico: look('wreath', '#562863', '#e95124', '#ffd046'),
};
const sides = [-1, 1];
const ebony = 0x211a31;

export function headdress(rig: Rig, head: Matrix4, district: Costume, wave: number) {
  const { style, trim, inlay } = district;
  switch (style) {
    case 'wreath':
      for (const s of sides) {
        rig.part('cloth', trim, head, s * 0.181, 0.198, -0.035, 0.2, 0.21, 0.3, -0.36, -s * 0.44);
        rig.part(
          'plate',
          inlay,
          head,
          s * 0.122,
          0.26,
          0.088,
          0.135,
          0.131,
          0.154,
          -0.68,
          -s * 0.34,
          0.6,
        );
        rig.part(
          'fang',
          trim,
          head,
          s * 0.221,
          0.225,
          -0.147,
          0.126,
          0.344,
          0.174,
          -1.34,
          -s * 0.26,
        );
      }
      break;
    case 'fin':
      rig.part('fang', trim, head, 0, 0.218, -0.188, 0.109, 0.563, 0.267, -1.03);
      for (const s of sides) {
        rig.part(
          'fang',
          inlay,
          head,
          0.247 * s,
          0.12,
          -0.129,
          0.214,
          0.392,
          0.178,
          -1.13,
          -s * (0.76 + 0.13 * wave),
        );
        rig.part('fang', trim, head, 0.259 * s, 0.062, -0.06, 0.165, 0.323, 0.156, -1.4, -s * 0.78);
      }
      break;
    case 'cans':
      rig.part('plate', trim, head, 0, 0.239, -0.039, 0.54, 0.083, 0.147);
      for (const s of sides) {
        rig.part(
          'plate',
          ebony,
          head,
          s * 0.26,
          0.119,
          -0.033,
          0.165,
          0.31,
          0.266,
          -0.34,
          -s * 0.26,
        );
        rig.part(
          'plate',
          trim,
          head,
          s * 0.295,
          0.138,
          -0.033,
          0.139,
          0.202,
          0.212,
          -0.34,
          -s * 0.26,
        );
        rig.part(
          'light',
          inlay,
          head,
          s * 0.322,
          0.222,
          -0.075,
          0.067,
          0.087,
          0.159,
          -0.34,
          -s * 0.26,
        );
      }
      break;
    case 'ears':
      for (const s of sides) {
        rig.part('fang', trim, head, s * 0.206, 0.237, -0.1, 0.305, 0.454, 0.247, -0.53, -s * 0.45);
        rig.part(
          'fang',
          inlay,
          head,
          s * 0.217,
          0.25,
          -0.018,
          0.168,
          0.277,
          0.18,
          -0.53,
          -s * 0.45,
        );
      }
      break;
    case 'cap':
      rig.part('shaft', trim, head, 0, 0.229, -0.055, 0.663, 0.169, 0.593, -0.133);
      rig.part('shaft', inlay, head, 0, 0.172, -0.03, 0.635, 0.047, 0.57, -0.133);
      rig.part('plate', ebony, head, 0, 0.167, 0.235, 0.478, 0.061, 0.247, 0.044);
      rig.part('plate', inlay, head, 0, 0.321, -0.066, 0.122, 0.042, 0.196, -0.133, 0, 0.6);
      break;
    case 'visor':
      rig.part('shaft', trim, head, 0, 0.184, -0.038, 0.591, 0.107, 0.574, -0.19);
      rig.part('plate', trim, head, 0, 0.168, 0.245, 0.54, 0.067, 0.24, -0.058);
      rig.part('plate', inlay, head, 0, 0.183, 0.353, 0.535, 0.059, 0.062);
      break;
    case 'plume':
    case 'ice':
      for (let i = -2; i <= 2; i++) {
        const length = 0.68 - 0.115 * Math.abs(i);
        rig.part(
          'fang',
          i % 2 ? inlay : trim,
          head,
          i * 0.115,
          0.275,
          -0.161,
          0.146,
          length,
          0.208,
          -0.852 + 0.1 * wave,
          -i * 0.419,
        );
        if (style === 'plume' && !(i % 2))
          rig.part(
            'plate',
            inlay,
            head,
            i * 0.15,
            0.359,
            -0.258,
            0.099,
            0.046,
            0.14,
            -0.672,
            -i * 0.46,
          );
      }
  }
}

export function cap2d(c: CanvasRenderingContext2D, { style, trim, inlay }: Costume) {
  c.fillStyle = trim;
  if (style === 'cap' || style === 'visor') {
    c.fillRect(0.055, -0.294, 0.113, 0.588);
    c.fillRect(0.154, -0.23, 0.094, 0.46);
    c.fillStyle = inlay;
    c.fillRect(0.064, -0.294, 0.039, 0.588);
    if (style === 'cap') c.fillRect(-0.136, -0.047, 0.139, 0.094);
  } else if (style === 'plume' || style === 'ice' || style === 'fin' || style === 'ears') {
    for (let i = -2; i <= 2; i++) {
      if (style === 'ears' && Math.abs(i) !== 2) continue;
      c.fillStyle = i % 2 ? inlay : trim;
      c.beginPath();
      c.moveTo(0.075, i * 0.098 - 0.11);
      c.lineTo((style === 'plume' ? -0.652 : -0.515) + Math.abs(i) * 0.083, i * 0.215);
      c.lineTo(0.075, i * 0.098 + 0.11);
      c.closePath();
      c.fill();
    }
  } else {
    for (const s of sides) {
      c.fillStyle = trim;
      if (style === 'cans') c.fillRect(-0.1, s * 0.297 - 0.065, 0.256, 0.13);
      else {
        c.beginPath();
        c.arc(-0.081, s * 0.208, 0.112, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = inlay;
      c.fillRect(-0.045, s * 0.23 - 0.046, 0.119, 0.092);
    }
  }
}
