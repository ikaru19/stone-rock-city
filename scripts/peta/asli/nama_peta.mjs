// Districts and places for the board on the corner of the screen (nama.json), from peta.json. Only our own names go in, never the real ones.
/** Short spoken names stay as they are written in peta.json. A place covers its own ground, but never less than twenty metres and never a whole district. */
export const nama = plan => {
  const places = plan.landmarks.filter(l => l.importance >= 2 || l.w * l.d > 900).map(l => ({ name: l.ourName, x: Math.round(l.x), z: Math.round(l.z), r: Math.round(Math.min(110, Math.max(20, Math.hypot(l.w, l.d) / 2 * .8))) })).sort((a, b) => a.r - b.r)
  const kampung = plan.districts.flatMap(d => d.kampung.map(k => ({ name: k.nama, x: k.x, z: k.z, r: Math.min(k.r, 260) })))
  // a district reaches half way to its neighbours
  const districts = plan.districts.map(d => { const near = plan.districts.filter(e => e !== d).map(e => Math.hypot(e.x - d.x, e.z - d.z)).sort((a, b) => a - b); return { name: d.name, x: d.x, z: d.z, r: Math.round(Math.min(900, Math.max(260, (near[0] + near[1]) / 2 * .75))) } })
  return { places, districts, kampung }
}
