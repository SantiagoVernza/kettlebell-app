// Poses tomadas de figs.py (mismas coordenadas).
import type { Pose } from './figs';

type J = Pose['j'];
const STAND: J = { head: [100, 40], sh: [100, 64], hip: [100, 118], knee: [101, 156], ank: [100, 190], toe: [114, 194] };
const stand = (kw: J): J => ({ ...STAND, ...kw });

const BENCH = '<rect x="140" y="148" width="44" height="48" rx="3" fill="#d9cfbf"/><rect x="136" y="144" width="52" height="7" rx="3" fill="#c4b59f"/>';

export const POSES: Record<string, Pose> = {
  goblet_top: { j: stand({ elb: [110, 98], wri: [116, 80] }), kb: 90, hl: ['thigh', 'glute'], arrows: ['M62,96 L62,140'] },
  goblet: {
    j: { head: [106, 62], sh: [98, 86], hip: [80, 138], knee: [118, 140], ank: [112, 190], toe: [128, 194], elb: [114, 118], wri: [122, 96] },
    kb: 90, hl: ['thigh', 'glute'], arrows: ['M54,150 L54,104'],
  },
  swing_hinge: {
    j: { head: [140, 70], sh: [124, 84], hip: [84, 120], knee: [98, 156], ank: [92, 190], toe: [106, 194], elb: [118, 112], wri: [102, 136] },
    kb: 120, hl: ['thigh', 'glute'], arrows: ['M118,176 Q160,172 166,126'],
  },
  swing_top: { j: stand({ elb: [122, 70], wri: [144, 70] }), kb: 0, hl: ['thigh', 'glute'], arrows: ['M176,98 Q168,150 128,166'] },
  pushup_top: {
    j: { head: [174, 118], sh: [156, 132], hip: [106, 158], knee: [72, 174], ank: [38, 186], toe: [30, 194], elb: [158, 162], wri: [158, 190] },
    hl: ['chest', 'uarm'], arrows: ['M192,116 L192,156'],
  },
  pushup_bottom: {
    j: { head: [176, 160], sh: [156, 170], hip: [106, 178], knee: [72, 184], ank: [38, 188], toe: [30, 194], elb: [136, 158], wri: [152, 190] },
    hl: ['chest', 'uarm'], arrows: ['M192,170 L192,130'],
  },
  row: {
    j: {
      head: [150, 84], sh: [132, 96], hip: [80, 116], knee: [96, 152], ank: [94, 190], toe: [108, 194],
      fknee: [68, 154], fank: [58, 190], ftoe: [70, 194], felb: [150, 120], fwri: [158, 142], elb: [112, 78], wri: [118, 104],
    },
    kb: 90, hl: ['chest', 'uarm', 'farm'], props: [BENCH], arrows: ['M138,150 L138,112'],
  },
  plank: {
    j: { head: [174, 136], sh: [156, 148], hip: [106, 164], knee: [72, 176], ank: [38, 186], toe: [30, 194], elb: [156, 188], wri: [186, 190] },
    hl: ['core'], arrows: [['M34,172 L168,128', false]],
  },
  rdl_top: { j: stand({ elb: [104, 92], wri: [108, 118] }), kb: 90, hl: ['thigh', 'glute'], arrows: ['M84,112 L56,112'] },
  rdl_bottom: {
    j: { head: [146, 82], sh: [128, 92], hip: [80, 116], knee: [90, 154], ank: [90, 190], toe: [104, 194], elb: [126, 120], wri: [122, 146] },
    kb: 90, hl: ['thigh', 'glute'], arrows: ['M56,124 Q52,86 84,82'],
  },
  press_rack: { j: stand({ elb: [112, 94], wri: [112, 70] }), kb: 125, hl: ['delt', 'uarm'], arrows: ['M150,90 L150,30'] },
  press_top: { j: stand({ elb: [104, 36], wri: [106, 8] }), kb: 150, hl: ['delt', 'uarm'] },
  split: {
    j: {
      head: [100, 52], sh: [100, 76], hip: [100, 132], knee: [136, 136], ank: [134, 190], toe: [150, 194],
      fknee: [84, 184], fank: [52, 186], ftoe: [42, 194], elb: [102, 106], wri: [104, 130],
    },
    kb: 90, hl: ['thigh', 'glute', 'fthigh'], arrows: ['M64,80 L64,124', 'M170,124 L170,80'],
  },
  bottoms: { j: stand({ elb: [126, 68], wri: [128, 42] }), kb: -90, hl: ['farm', 'delt'] },
  bridge_down: {
    j: { head: [28, 182], sh: [48, 184], hip: [100, 186], knee: [132, 152], ank: [146, 190], toe: [160, 194], elb: [74, 170], wri: [100, 146] },
    kb: 90, hl: ['glute', 'thigh', 'core'], vb: '10 84 186 118', arrows: ['M182,176 L182,132'],
  },
  bridge_up: {
    j: { head: [28, 182], sh: [48, 184], hip: [106, 146], knee: [138, 140], ank: [146, 190], toe: [160, 194], elb: [78, 150], wri: [106, 108] },
    kb: 90, hl: ['glute', 'thigh', 'core'], vb: '10 84 186 118',
  },
  dl_bottom: {
    j: { head: [140, 84], sh: [124, 96], hip: [82, 126], knee: [106, 148], ank: [98, 190], toe: [112, 194], elb: [120, 126], wri: [112, 158] },
    kb: 90, hl: ['thigh', 'glute'], arrows: ['M58,166 L58,112'],
  },
  dl_top: { j: stand({ elb: [104, 92], wri: [108, 118] }), kb: 90, hl: ['thigh', 'glute'], arrows: ['M66,100 Q60,132 80,150'] },
  floor_bottom: {
    j: { head: [28, 182], sh: [48, 184], hip: [100, 186], knee: [132, 152], ank: [146, 190], toe: [160, 194], elb: [76, 188], wri: [74, 156] },
    kb: 150, hl: ['chest', 'uarm'], vb: '10 84 186 118', arrows: ['M100,152 L100,108'],
  },
  floor_top: {
    j: { head: [28, 182], sh: [48, 184], hip: [100, 186], knee: [132, 152], ank: [146, 190], toe: [160, 194], elb: [53, 152], wri: [56, 120] },
    kb: 150, hl: ['chest', 'uarm'], vb: '10 84 186 118',
  },
  thruster_bottom: {
    j: { head: [106, 62], sh: [98, 86], hip: [80, 138], knee: [118, 140], ank: [112, 190], toe: [128, 194], elb: [114, 118], wri: [122, 96] },
    kb: 90, hl: ['thigh', 'glute', 'delt'], arrows: ['M54,150 L54,50'],
  },
  thruster_top: { j: stand({ elb: [110, 36], wri: [114, 6] }), kb: 60, hl: ['thigh', 'glute', 'delt'], arrows: ['M150,96 L150,20'] },
  climber_near: {
    j: {
      head: [178, 120], sh: [158, 134], hip: [104, 144], knee: [136, 166], ank: [102, 178], toe: [96, 188],
      fknee: [70, 166], fank: [38, 186], ftoe: [30, 194], elb: [159, 162], wri: [159, 190],
    },
    hl: ['core', 'hipflex'], arrows: ['M62,190 Q90,200 122,184'],
  },
  climber_far: {
    j: {
      head: [178, 120], sh: [158, 134], hip: [104, 144], knee: [70, 166], ank: [38, 186], toe: [30, 194],
      fknee: [136, 166], fank: [102, 178], ftoe: [96, 188], elb: [159, 162], wri: [159, 190],
    },
    hl: ['core', 'hipflex'], arrows: ['M122,184 Q90,200 62,190'],
  },
  curl_down: { j: stand({ elb: [103, 94], wri: [106, 120] }), kb: 90, hl: ['uarm'], arrows: ['M140,140 Q150,104 132,86'] },
  curl_up: { j: stand({ elb: [104, 94], wri: [120, 72] }), kb: 90, hl: ['uarm'] },
  tri_top: { j: stand({ elb: [104, 36], wri: [105, 6] }), kb: 132, hl: ['uarm'] },
  tri_bottom: { j: stand({ elb: [106, 30], wri: [84, 46] }), kb: 100, hl: ['uarm'], arrows: ['M136,44 L136,4'] },
};
