/**
 * Browser stand-ins for the few node:crypto calls the API handler makes. Used ONLY by the
 * self-contained artifact preview build (VITE_ROUTER=memory). Not cryptographically secure and
 * never part of the production bundle or the server.
 */
function fnv(s: string, seed: number) { let h = seed >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
const hex64 = (s: string) => [1, 2, 3, 4, 5, 6, 7, 8].map((k) => fnv(s, 2166136261 + k * 977).toString(16).padStart(8, '0')).join('');
class H { private d = ''; constructor(private key = '') {} update(x: string) { this.d += x; return this; } digest(enc?: string): any { const h = hex64(this.key + '|' + this.d); if (enc === 'hex') return h; return Uint8Array.from(h.match(/../g)!.map((b) => parseInt(b, 16))); } }
export const createHash = () => new H();
export const createHmac = (...a: string[]) => new H(a[1]);
export const randomBytes = (n: number) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return { toString: (enc: string) => (enc === 'hex' ? [...a].map((b) => b.toString(16).padStart(2, '0')).join('') : btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')) }; };
export const randomUUID = () => crypto.randomUUID();
export const timingSafeEqual = (a: { toString(): string }, b: { toString(): string }) => String(a) === String(b);
export const existsSync = () => false; export const mkdirSync = () => {}; export const readFileSync = () => ''; export const writeFileSync = () => {}; export const dirname = (p: string) => p;
