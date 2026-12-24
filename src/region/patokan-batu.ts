import type { Landmark } from './patokan.ts'
import { cemara, gapuraOyot, gapuraSewa, jembatan, kembang, ketan, mantol, menara, noni, pakanOli, posKates, simpangKates, trembesi, vilaPak } from './patokan-batu-jalan.ts'
import { hotelWit, jagadAntri, lapakKelip, museumNgetem, ngalamun, oraPrei, pasarWetan } from './patokan-batu-besar.ts'
import { biara, gerejaPojok, makamPahlawan, makamPinggir, masjidKembar, masjidPutih, sma } from './patokan-batu-tenang.ts'
import { agro, anggrek, graha, krisan, mal, masukAngin, pemandian, sawahNdak, sawi, sirep, stadion, terminal } from './patokan-batu-kota.ts'
/** Landmarks of the town district (Steenberg itself). Sizes: patokan-batu-ukuran.ts. */
export const BATU: [RegExp, Landmark][] = [
  [/menara setrum/i, menara], [/mantol loro/i, mantol], [/kembang sakdalan/i, kembang], [/gapura oyot/i, gapuraOyot], [/gapura sewa/i, gapuraSewa], [/jembatan kali turu/i, jembatan], [/lorong trembesi/i, trembesi], [/pos simpang kates/i, posKates], [/simpang kates/i, simpangKates], [/putri tetep senyum/i, noni], [/vila-?pak-?vila/i, vilaPak], [/ketan antre/i, ketan], [/oli,? dan rujak/i, pakanOli], [/cemara peng/i, cemara],
  [/pasar wetan/i, pasarWetan], [/museum ngetem/i, museumNgetem], [/jagad antri/i, jagadAntri], [/hotel wit palsu/i, hotelWit], [/ora prei/i, oraPrei], [/bukit ngalamun/i, ngalamun], [/lapak kelip/i, lapakKelip],
  [/gereja pojok/i, gerejaPojok], [/makam pahlawan/i, makamPahlawan], [/biara dan sekolah/i, biara], [/makam pinggir kutha/i, makamPinggir], [/masjid putih/i, masjidPutih], [/masjid menara kembar/i, masjidKembar], [/sma negeri 2/i, sma],
  [/graha paripurna/i, graha], [/hotel sirep/i, sirep], [/anggrek plastik/i, anggrek], [/sawah ndak didol/i, sawahNdak], [/pemandian sumuk/i, pemandian], [/wis kepethik/i, agro], [/omah krisan/i, krisan], [/ladang sawi baris/i, sawi], [/stadion embun/i, stadion], [/terminal wetan/i, terminal], [/mal lumayan/i, mal], [/museum masuk angin/i, masukAngin],
]
