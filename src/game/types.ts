import type * as THREE from 'three'
import type { Look, Person } from '../people'
import type { Car } from '../vehicles'

/** Shared agreement between the game modules in this folder. Nobody changes it without need: every module and both hosts (arena.ts and main.ts) rely on it. */
export type XZ = { x: number; z: number }
/** A place to stand, with the direction to face. Heading a: forward is (sin a, cos a), the same as everywhere else in the project. */
export type Spot = XZ & { a: number }

/** The ground the modules run on. The arena and the town each supply one. */
export type Place = {
  /** height that feet and wheels touch */ h(x: number, z: number): number
  /** pushes p out of walls and poles, true when it touched something */ collide(p: XZ, r: number): boolean
  /** d < 0 means on the road */ road(x: number, z: number): { d: number }
}

/** Any person on foot. The host owns the list; a module that wants to steer somebody takes them first and gives them back afterwards. */
export type Actor = { p: Person; x: number; z: number; v: number; /** name of the module steering this person */ by: string | null; /** 0 runs away, 1 steps in */ brave: number }
export type People = {
  /** all: also those who sit on a mat or a bench for good */ near(x: number, z: number, r: number, all?: boolean): Actor[]
  /** false when somebody else is already steering them */ take(a: Actor, by: string): boolean
  give(a: Actor): void
  add(look: Look, at: Spot): Actor
  remove(a: Actor): void
}

export type Ride = {
  id: number; kind: 'car' | 'scooter'; name: string; g: THREE.Object3D; car?: Car
  x: number; z: number; heading: number; speed: number; lean: number
  owner: 'player' | 'someone'; /** 0 easy to start, 1 hard */ hard: number
  /** engine on */ on: boolean; /** visible person inside or on it */ driver: Person | null
  /** a vehicle with a job: its kind, as in dinas-data.ts and dinas-motor.ts */ dinas?: string
  /** which motorbike, a key of kendaraan/motor.ts; a car knows its own by car.m.id */ jenis?: string; /** kg on the load floor */ muat?: number
}
/** Vehicles driven by townspeople. The host lets go of one when the player takes it. */
export type Drivers = { near(x: number, z: number, r: number): Ride[]; detach(r: Ride): void }

export type Crime = 'steal' | 'carjack' | 'alarm' | 'hit'
export type Event =
  | { t: 'crime'; what: Crime; x: number; z: number; ride?: Ride; victim?: Actor }
  | { t: 'shout'; text: string; who: Actor; /** small talk: nobody leaves his counter for it */ santai?: boolean; /** only said: nobody turns round */ soft?: boolean }
  | { t: 'heat'; level: number }
  | { t: 'caught'; by: 'warga' | 'polisi' }
  | { t: 'escaped' }
  | { t: 'sale'; shop: string; item: string; price: number; player: boolean }
  | { t: 'note'; text: string }
export class Bus {
  private f = new Set<(e: Event) => void>()
  on(f: (e: Event) => void) { this.f.add(f); return () => this.f.delete(f) }
  emit(e: Event) { for (const f of [...this.f]) f(e) }
}

/** What every module gets each frame. */
export type Now = { /** hour of the day, 0 to 24 */ hour: number; rain: number; player: XZ & { heading: number; speed: number; ride: Ride | null; person: Person } }

/** Everything a shop needs so that people can work and buy there. */
export type Shop = {
  id: string; name: string; kind: 'warung' | 'toko' | 'gerobak'; open: [number, number]
  /** behind the counter, facing the customer */ keeper: Spot
  /** where the customer who is being served stands, facing the counter */ serve: Spot
  /** next in line, nearest first */ queue: Spot[]
  /** y is the seat height above the ground */ seats: (Spot & { y: number })[]
  /** where customers come from and leave to */ door: Spot
  menu: { name: string; price: number; /** eaten here, needs a seat */ here: boolean }[]
}
