import type { Skin } from './pen.ts'
/** What makes one part of the town look different from the next, before any single house is looked at. */
export type Style = {
  /** wall colours, most frequent first */ walls: string[]; /** share of loud colours */ bold: number; trims: string[]; roofs: string[]; /** steepness of roofs: more rain up on the mountain */ slope: number
  /** wooden posts and doors */ wood: boolean; /** share of walls without plaster paint: woven bamboo, brick */ raw: number; /** what low fences are made of */ fence: ('pagar-tanaman' | 'bambu' | 'tembok' | 'besi' | 'batu')[]; yard: Skin; yardCol: string; /** trees in yards */ trees: ('buah' | 'pisang' | 'pinus' | 'kamboja' | 'bunga' | 'bambu')[]
}
const PALE = ['#f3ead2', '#fff9ec', '#e9dcb4', '#c9dbe4', '#cfe0cf', '#f2dc8c'], WARM = ['#f0c9a4', '#e9dcb4', '#e8b99a', '#f3ead2', '#d8c39c', '#e2a58d'], GAY = ['#a9c8cf', '#f2dc8c', '#e2a58d', '#b8d0bb', '#e6c3cf', '#c7d79a', '#bfc8dd', '#f0c9a4'], WHITE = ['#fff9ec', '#f3ead2', '#eef0ea', '#e9dcb4']
const T = ['#3f8f6b', '#d8792f', '#a93a32', '#2f6f96', '#6f8f3a', '#2f8c8a', '#7a4a2c', '#8c4a6e'], RED = ['#ffffff', '#f7dccb', '#ffcfb2', '#e8c6a8'], OLD = ['#d8bfb2', '#a89a90', '#c9a08c', '#e8c6a8', '#f7dccb']
const S = (o: Partial<Style>): Style => ({ walls: PALE, bold: .1, trims: T, roofs: RED, slope: .55, wood: false, raw: .08, fence: ['tembok', 'pagar-tanaman', 'besi'], yard: 'slab', yardCol: '#ded8ca', trees: ['buah', 'pisang'], ...o })
export const STYLES: Record<string, Style> = {
  // loud paint against the grey of the river, wood and zinc
  Bantaran: S({ walls: GAY, bold: .3, roofs: OLD, slope: .5, raw: .22, fence: ['bambu', 'tembok'], trees: ['pisang', 'bambu'] }),
  'Balai Kota': S({ walls: WHITE, bold: .04, trims: ['#1d4f7a', '#3f6b4a', '#7a4a2c'], slope: .6, fence: ['besi', 'tembok', 'pagar-tanaman'] }),
  'Pasar Wetan': S({ walls: [...GAY, ...WARM], bold: .28, roofs: OLD, raw: .14, fence: ['tembok', 'besi'] }), Jejer: S({ walls: [...PALE, ...GAY], bold: .15 }),
  Kedelai: S({ walls: WARM, bold: .1, roofs: OLD, raw: .2, fence: ['tembok', 'bambu'], trees: ['pisang', 'buah'] }), 'Gerbang Ngisor': S({ walls: WHITE, bold: .16, roofs: RED, slope: .5, fence: ['tembok', 'besi'] }),
  'Sawah Jembar': S({ walls: WARM, roofs: OLD, wood: true, raw: .16, fence: ['bambu', 'pagar-tanaman'], yard: 'ground', yardCol: '#e6d6b8', trees: ['pisang', 'buah', 'bambu'] }), 'Wetan Kali': S({ walls: [...WARM, ...PALE], roofs: OLD, wood: true, raw: .16, fence: ['bambu', 'pagar-tanaman', 'batu'], yard: 'ground', yardCol: '#e6d6b8', trees: ['buah', 'pisang'] }),
  Kenikir: S({ walls: [...PALE, '#f0c9a4', '#e6c3cf'], bold: .12, slope: .62, wood: true, raw: .06, fence: ['pagar-tanaman', 'batu', 'tembok'], yard: 'ground', yardCol: '#d8d0b0', trees: ['bunga', 'buah'] }),
  Nduwur: S({ walls: PALE, slope: .7, wood: true, fence: ['batu', 'pagar-tanaman'], yard: 'ground', yardCol: '#cfd0a8', trees: ['buah', 'pinus'] }), 'Pucuk Adem': S({ walls: [...WARM, ...PALE], roofs: OLD, slope: .78, wood: true, raw: .2, fence: ['batu', 'bambu'], yard: 'ground', yardCol: '#c9bfa0', trees: ['pinus'] }),
  'Jembar Kidul': S({ walls: [...GAY, ...PALE], bold: .2 }), Sukoresik: S({ walls: WHITE, roofs: OLD, raw: .16, fence: ['bambu', 'tembok'], yard: 'ground', yardCol: '#d8c8a8', trees: ['pisang', 'buah'] }),
  Sumuk: S({ walls: [...WHITE, '#cfe0cf'], slope: .7, wood: true, fence: ['batu', 'pagar-tanaman'], yard: 'grass', yardCol: '#c9e08a', trees: ['bunga', 'pinus'] }), 'Tanjakan Mantol': S({ slope: .7, wood: true, raw: .3, fence: ['bambu', 'batu'], yard: 'ground', yardCol: '#c9bfa0', trees: ['pinus'] }),
  Sledren: S({ walls: [...PALE, ...WARM], slope: .68, wood: true, fence: ['batu', 'bambu', 'pagar-tanaman'], yard: 'ground', yardCol: '#d0c8a4', trees: ['buah', 'pinus'] }), 'Dusun Puhan': S({ walls: [...WARM, ...WHITE], roofs: OLD, slope: .74, wood: true, raw: .16, fence: ['batu', 'bambu'], yard: 'ground', yardCol: '#c4c890', trees: ['pinus', 'pisang'] }),
}
/* the villages of the dense map (PETA-PADAT.md): which look each of them has */
const ROMAN: Record<string, string[]> = {
  Bantaran: ['Jungkat Lor'], 'Pasar Wetan': ['Jungkat', 'Temu Mas'], 'Balai Kota': ['Ngunggah'], Jejer: ['Jungkat Kidul', 'Mojok Rejo'], Kedelai: ['Mbejo', 'Ijo Rejo'], 'Gerbang Ngisor': ['Dadar Rejo'], 'Sawah Jembar': ['Temu Mas Wetan', 'Terong Rejo'], 'Wetan Kali': ['Dhelikan', 'Purna Tugas'], Kenikir: ['Sido Kembang', 'Gunung Sore'], Nduwur: ['Nuwun Sewu', 'Nuwun Sewu Ngisor', 'Kungkum', 'Njaluk Tulung', 'Penginepan'],
  'Pucuk Adem': ['Nunggu', 'Sumber Berantas', 'Banyu Umeb'], 'Jembar Kidul': ['Oro-Oro Jembar', 'Bulu Tangkis'], Sukoresik: ['Mlengkung'], Sledren: ['Songgo Rejeki', 'Sumber Kabar', 'Bumi Adem', 'Sumber Wangi', 'Pandan Wangi'], 'Dusun Puhan': ['Banyu Merto', 'Prau', 'Jembar Kulon', 'Bukit Ngalamun'],
}
for (const [gaya, desa] of Object.entries(ROMAN)) for (const d of desa) STYLES[d] = STYLES[gaya]
const PLAIN = S({ walls: [...PALE, ...WARM], bold: .14 })
export const styleOf = (district: string) => STYLES[district] ?? STYLES[Object.keys(STYLES).find(k => district.toLowerCase().includes(k.toLowerCase())) ?? ''] ?? PLAIN
