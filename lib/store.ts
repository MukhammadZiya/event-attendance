import "server-only";
import { put, get, list } from "@vercel/blob";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";

export type Participant = {
  id: string;
  fullName: string;
  birthDate: string; // YYYY-MM-DD
  phone: string;
  attending: boolean;
  registeredAt: string; // ISO
};

export type CheckIn = { id: string; checkedInAt: string; by?: string };

export type ParticipantRow = Participant & { checkedInAt: string | null };

const useBlob = !!process.env.BLOB_READ_WRITE_TOKEN;
const LOCAL_DIR = path.join(process.cwd(), ".data");

/* ---------- low-level JSON storage (Vercel Blob in prod, local files in dev) ---------- */

async function writeJson(key: string, data: unknown, overwrite = true): Promise<boolean> {
  const body = JSON.stringify(data);
  if (useBlob) {
    try {
      await put(key, body, {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: overwrite,
        contentType: "application/json",
      });
      return true;
    } catch (e) {
      if (!overwrite && /already exists/i.test(String((e as Error)?.message))) return false;
      throw e;
    }
  }
  const file = path.join(LOCAL_DIR, key);
  await fs.mkdir(path.dirname(file), { recursive: true });
  try {
    await fs.writeFile(file, body, { flag: overwrite ? "w" : "wx" });
    return true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw e;
  }
}

async function readJson<T>(key: string): Promise<T | null> {
  if (useBlob) {
    try {
      const res = await get(key, { access: "private", useCache: false });
      if (!res || res.statusCode !== 200) return null;
      return (await new Response(res.stream).json()) as T;
    } catch (e) {
      if ((e as Error)?.name === "BlobNotFoundError") return null;
      throw e;
    }
  }
  try {
    return JSON.parse(await fs.readFile(path.join(LOCAL_DIR, key), "utf8")) as T;
  } catch {
    return null;
  }
}

async function removeKey(key: string): Promise<void> {
  if (useBlob) {
    const { del } = await import("@vercel/blob");
    await del(key);
    return;
  }
  await fs.rm(path.join(LOCAL_DIR, key), { force: true });
}

async function listKeys(prefix: string): Promise<string[]> {
  if (useBlob) {
    const keys: string[] = [];
    let cursor: string | undefined;
    do {
      const res = await list({ prefix, cursor, limit: 1000 });
      keys.push(...res.blobs.map((b) => b.pathname));
      cursor = res.hasMore ? res.cursor : undefined;
    } while (cursor);
    return keys;
  }
  try {
    const files = await fs.readdir(path.join(LOCAL_DIR, prefix));
    return files.map((f) => prefix + f);
  } catch {
    return [];
  }
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    })
  );
  return out;
}

/* ---------- domain ---------- */

const pKey = (id: string) => `participants/${id}.json`;
const cKey = (id: string) => `checkins/${id}.json`;
const phoneKey = (phone: string) => `phones/${phone.replace(/[^\d]/g, "")}.json`;

export function normalizePhone(phone: string) {
  const trimmed = phone.trim();
  const plus = trimmed.startsWith("+") ? "+" : "";
  return plus + trimmed.replace(/[^\d]/g, "");
}

const normName = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

export async function registerParticipant(
  input: Omit<Participant, "id" | "registeredAt">
): Promise<{ ok: true; participant: Participant; existing: boolean } | { ok: false; error: string }> {
  const phone = normalizePhone(input.phone);
  const existing = await readJson<{ id: string }>(phoneKey(phone));
  if (existing) {
    const p = await readJson<Participant>(pKey(existing.id));
    if (p) {
      if (normName(p.fullName) !== normName(input.fullName)) {
        return { ok: false, error: "This phone number is already registered under a different name." };
      }
      // Same person registering again: update their details, keep the same ticket.
      const updated: Participant = { ...p, ...input, phone, fullName: input.fullName.trim() };
      await writeJson(pKey(p.id), updated);
      return { ok: true, participant: updated, existing: true };
    }
  }
  const participant: Participant = {
    id: randomUUID(),
    fullName: input.fullName.trim().replace(/\s+/g, " "),
    birthDate: input.birthDate,
    phone,
    attending: input.attending,
    registeredAt: new Date().toISOString(),
  };
  await writeJson(pKey(participant.id), participant);
  await writeJson(phoneKey(phone), { id: participant.id });
  return { ok: true, participant, existing: false };
}

export async function getParticipant(id: string): Promise<Participant | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return readJson<Participant>(pKey(id));
}

export async function getCheckIn(id: string): Promise<CheckIn | null> {
  return readJson<CheckIn>(cKey(id));
}

export async function checkIn(
  id: string
): Promise<
  | { status: "checked_in"; participant: Participant; checkedInAt: string }
  | { status: "already"; participant: Participant; checkedInAt: string }
  | { status: "not_found" }
> {
  const participant = await getParticipant(id);
  if (!participant) return { status: "not_found" };
  const record: CheckIn = { id, checkedInAt: new Date().toISOString() };
  const created = await writeJson(cKey(id), record, false);
  if (created) return { status: "checked_in", participant, checkedInAt: record.checkedInAt };
  const prev = await getCheckIn(id);
  return { status: "already", participant, checkedInAt: prev?.checkedInAt ?? record.checkedInAt };
}

export async function undoCheckIn(id: string) {
  await removeKey(cKey(id));
}

export async function deleteParticipant(id: string) {
  const p = await getParticipant(id);
  if (!p) return;
  await removeKey(cKey(id)).catch(() => {});
  await removeKey(phoneKey(p.phone)).catch(() => {});
  await removeKey(pKey(id));
}

export async function listParticipants(): Promise<ParticipantRow[]> {
  const [pKeys, cKeys] = await Promise.all([listKeys("participants/"), listKeys("checkins/")]);
  const idOf = (k: string) => k.split("/").pop()!.replace(/\.json$/, "");
  const checkinIds = new Set(cKeys.map(idOf));
  const [participants, checkins] = await Promise.all([
    mapLimit(pKeys, 16, (k) => readJson<Participant>(k)),
    mapLimit([...checkinIds], 16, (id) => readJson<CheckIn>(cKey(id))),
  ]);
  const checkMap = new Map(checkins.filter(Boolean).map((c) => [c!.id, c!.checkedInAt]));
  return participants
    .filter((p): p is Participant => !!p)
    .map((p) => ({ ...p, checkedInAt: checkMap.get(p.id) ?? null }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}
