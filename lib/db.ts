import "server-only";
import { Redis } from "@upstash/redis";
import { promises as fs } from "fs";
import path from "path";

/*
  Minimal hash-store interface. Production: Upstash Redis (KV_REST_API_URL / KV_REST_API_TOKEN).
  Local dev without those variables: a JSON file in .data/.
  Every key is prefixed with "ea:" so this app never touches other data in a shared database.
*/
const PREFIX = "ea:";

export interface Hashes {
  hget(key: string, field: string): Promise<string | null>;
  hset(key: string, values: Record<string, string>): Promise<void>;
  hsetnx(key: string, field: string, value: string): Promise<boolean>;
  hdel(key: string, ...fields: string[]): Promise<void>;
  hgetall(key: string): Promise<Record<string, string>>;
  hlenMany(keys: string[]): Promise<number[]>;
  del(...keys: string[]): Promise<void>;
}

function upstash(): Hashes {
  const redis = new Redis({
    url: (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL)!,
    token: (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN)!,
    automaticDeserialization: false,
  });
  const k = (key: string) => PREFIX + key;
  return {
    async hget(key, field) { return (await redis.hget<string>(k(key), field)) ?? null; },
    async hset(key, values) { await redis.hset(k(key), values); },
    async hsetnx(key, field, value) { return (await redis.hsetnx(k(key), field, value)) === 1; },
    async hdel(key, ...fields) { if (fields.length) await redis.hdel(k(key), ...fields); },
    async hgetall(key) {
      // With automaticDeserialization off, Upstash returns HGETALL as a flat [field, value, ...] array.
      const raw = (await redis.hgetall(k(key))) as unknown;
      if (!raw) return {};
      if (Array.isArray(raw)) {
        const out: Record<string, string> = {};
        for (let i = 0; i + 1 < raw.length; i += 2) out[String(raw[i])] = String(raw[i + 1]);
        return out;
      }
      return Object.fromEntries(Object.entries(raw as Record<string, unknown>).map(([f, v]) => [f, typeof v === "string" ? v : JSON.stringify(v)]));
    },
    async hlenMany(keys) {
      if (!keys.length) return [];
      const p = redis.pipeline();
      keys.forEach((key) => p.hlen(k(key)));
      return (await p.exec()) as number[];
    },
    async del(...keys) { if (keys.length) await redis.del(...keys.map(k)); },
  };
}

function localFile(): Hashes {
  const file = path.join(process.cwd(), ".data", "db.json");
  let chain = Promise.resolve();
  async function load(): Promise<Record<string, Record<string, string>>> {
    try { return JSON.parse(await fs.readFile(file, "utf8")); } catch { return {}; }
  }
  async function save(d: Record<string, Record<string, string>>) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, JSON.stringify(d));
  }
  function tx<T>(fn: (d: Record<string, Record<string, string>>) => T): Promise<T> {
    const run = chain.then(async () => { const d = await load(); const r = fn(d); await save(d); return r; });
    chain = run.then(() => {}, () => {});
    return run;
  }
  return {
    hget: (key, field) => tx((d) => d[key]?.[field] ?? null),
    hset: (key, values) => tx((d) => { d[key] = { ...(d[key] || {}), ...values }; }),
    hsetnx: (key, field, value) => tx((d) => { d[key] ||= {}; if (field in d[key]) return false; d[key][field] = value; return true; }),
    hdel: (key, ...fields) => tx((d) => { fields.forEach((f) => delete d[key]?.[f]); }),
    hgetall: (key) => tx((d) => ({ ...(d[key] || {}) })),
    hlenMany: (keys) => tx((d) => keys.map((key) => Object.keys(d[key] || {}).length)),
    del: (...keys) => tx((d) => { keys.forEach((key) => delete d[key]); }),
  };
}

export const db: Hashes =
  process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL ? upstash() : localFile();
