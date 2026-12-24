import { Shape, simplify } from './simplify'

// works out simpler shapes on another processor core, so that loading and playing do not wait for them
self.onmessage = (e: MessageEvent<{ id: number; jobs: [Shape, number[]][] }>) => (self as unknown as { postMessage(m: unknown): void }).postMessage({ id: e.data.id, out: e.data.jobs.map(([g, errors]) => simplify(g, errors)) })
