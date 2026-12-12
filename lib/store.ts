import "server-only";
import { put, get, list } from "@vercel/blob";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID, randomBytes } from "crypto";

export type Program = {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD or ""
  description: string;
  open: boolean; // registration open
  createdAt: string;
};

export type ProgramSummary = Program & { registered: number; checkedIn: number };

export type Participant = {
  id: string;
  programId: string;
  fullName: string;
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
/*
  Layout:
    programs/<pid>.json             Program
    tickets/<id>.json               { programId }  (QR ticket id -> program)
    reg/<pid>/p/<id>.json           Participant
    reg/<pid>/c/<id>.json           CheckIn (created once; existence = arrived)
    reg/<pid>/phone/<digits>.json   { id }  (one registration per phone per program)
*/

const progKey = (pid: string) => `programs/${pid}.json`;
const ticketKey = (id: string) => `tickets/${id}.json`;
const pKey = (pid: string, id: string) => `reg/${pid}/p/${id}.json`;
const cKey = (pid: string, id: string) => `reg/${pid}/c/${id}.json`;
const phoneKey = (pid: string, phone: string) => `reg/${pid}/phone/${phone.replace(/[^\d]/g, "")}.json`;
const idOf = (k: string) => k.split("/").pop()!.replace(/\.json$/, "");

const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);
const isPid = (id: string) => /^[a-z0-9]{4,16}$/.test(id);

export function normalizePhone(phone: string) {
  const trimmed = phone.trim();
  const plus = trimmed.startsWith("+") ? "+" : "";
  return plus + trimmed.replace(/[^\d]/g, "");
}

const normName = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/* ----- programs ----- */

function newPid() {
  const a = "abcdefghjkmnpqrstuvwxyz23456789";
  return Array.from(randomBytes(6), (b) => a[b % a.length]).join("");
}

export async function createProgram(input: { name: string; date: string; description: string }): Promise<Program> {
  const program: Program = {
    id: newPid(),
    name: input.name.trim(),
    date: input.date,
    description: input.description.trim(),
    open: true,
    createdAt: new Date().toISOString(),
  };
  await writeJson(progKey(program.id), program);
  return program;
}

export async function getProgram(pid: string): Promise<Program | null> {
  if (!isPid(pid)) return null;
  return readJson<Program>(progKey(pid));
}

export async function updateProgram(pid: string, patch: Partial<Pick<Program, "name" | "date" | "description" | "open">>) {
  const p = await getProgram(pid);
  if (!p) return null;
  const updated = { ...p, ...patch, id: p.id };
  await writeJson(progKey(pid), updated);
  return updated;
}

export async function deleteProgram(pid: string) {
  const p = await getProgram(pid);
  if (!p) return;
  const keys = await listKeys(`reg/${pid}/p/`);
  await mapLimit(keys, 8, (k) => removeKey(ticketKey(idOf(k))).catch(() => {}));
  const all = [...keys, ...(await listKeys(`reg/${pid}/c/`)), ...(await listKeys(`reg/${pid}/phone/`))];
  await mapLimit(all, 8, (k) => removeKey(k).catch(() => {}));
  await removeKey(progKey(pid));
}

async function readPrograms(): Promise<Program[]> {
  const keys = await listKeys("programs/");
  const list = await mapLimit(keys, 16, (k) => readJson<Program>(k));
  return list.filter((p): p is Program => !!p).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listPrograms(): Promise<ProgramSummary[]> {
  await migrateLegacy();
  const programs = await readPrograms();
  return mapLimit(programs, 8, async (p) => {
    const [r, c] = await Promise.all([listKeys(`reg/${p.id}/p/`), listKeys(`reg/${p.id}/c/`)]);
    return { ...p, registered: r.length, checkedIn: c.length };
  });
}

export async function listOpenPrograms(): Promise<Program[]> {
  return (await readPrograms()).filter((p) => p.open);
}

/* ----- participants ----- */

export async function registerParticipant(
  pid: string,
  input: { fullName: string; phone: string; attending: boolean }
): Promise<{ ok: true; participant: Participant; existing: boolean } | { ok: false; error: "phoneTaken" | "closed" | "noProgram" }> {
  const program = await getProgram(pid);
  if (!program) return { ok: false, error: "noProgram" };
  if (!program.open) return { ok: false, error: "closed" };
  const phone = normalizePhone(input.phone);
  const existing = await readJson<{ id: string }>(phoneKey(pid, phone));
  if (existing) {
    const p = await readJson<Participant>(pKey(pid, existing.id));
    if (p) {
      if (normName(p.fullName) !== normName(input.fullName)) return { ok: false, error: "phoneTaken" };
      const updated: Participant = { ...p, attending: input.attending, phone, fullName: input.fullName.trim().replace(/\s+/g, " ") };
      await writeJson(pKey(pid, p.id), updated);
      return { ok: true, participant: updated, existing: true };
    }
  }
  const participant: Participant = {
    id: randomUUID(),
    programId: pid,
    fullName: input.fullName.trim().replace(/\s+/g, " "),
    phone,
    attending: input.attending,
    registeredAt: new Date().toISOString(),
  };
  await writeJson(pKey(pid, participant.id), participant);
  await writeJson(ticketKey(participant.id), { programId: pid });
  await writeJson(phoneKey(pid, phone), { id: participant.id });
  return { ok: true, participant, existing: false };
}

export async function getParticipant(id: string): Promise<Participant | null> {
  if (!isUuid(id)) return null;
  const t = await readJson<{ programId: string }>(ticketKey(id));
  if (!t) return null;
  return readJson<Participant>(pKey(t.programId, id));
}

export async function getCheckIn(p: Participant): Promise<CheckIn | null> {
  return readJson<CheckIn>(cKey(p.programId, p.id));
}

export async function checkIn(
  pid: string,
  id: string
): Promise<
  | { status: "checked_in"; participant: Participant; checkedInAt: string }
  | { status: "already"; participant: Participant; checkedInAt: string }
  | { status: "wrong_program"; participant: Participant; programName: string }
  | { status: "not_found" }
> {
  const participant = await getParticipant(id);
  if (!participant) return { status: "not_found" };
  if (participant.programId !== pid) {
    const other = await getProgram(participant.programId);
    return { status: "wrong_program", participant, programName: other?.name ?? "?" };
  }
  const record: CheckIn = { id, checkedInAt: new Date().toISOString() };
  const created = await writeJson(cKey(pid, id), record, false);
  if (created) return { status: "checked_in", participant, checkedInAt: record.checkedInAt };
  const prev = await readJson<CheckIn>(cKey(pid, id));
  return { status: "already", participant, checkedInAt: prev?.checkedInAt ?? record.checkedInAt };
}

export async function undoCheckIn(pid: string, id: string) {
  if (!isPid(pid) || !isUuid(id)) return;
  await removeKey(cKey(pid, id));
}

export async function deleteParticipant(pid: string, id: string) {
  const p = await getParticipant(id);
  if (!p || p.programId !== pid) return;
  await removeKey(cKey(pid, id)).catch(() => {});
  await removeKey(phoneKey(pid, p.phone)).catch(() => {});
  await removeKey(ticketKey(id)).catch(() => {});
  await removeKey(pKey(pid, id));
}

export async function listParticipants(pid: string): Promise<ParticipantRow[]> {
  if (!isPid(pid)) return [];
  const [pKeys, cKeys] = await Promise.all([listKeys(`reg/${pid}/p/`), listKeys(`reg/${pid}/c/`)]);
  const [participants, checkins] = await Promise.all([
    mapLimit(pKeys, 16, (k) => readJson<Participant>(k)),
    mapLimit(cKeys, 16, (k) => readJson<CheckIn>(k)),
  ]);
  const checkMap = new Map(checkins.filter(Boolean).map((c) => [c!.id, c!.checkedInAt]));
  return participants
    .filter((p): p is Participant => !!p)
    .map((p) => ({ ...p, checkedInAt: checkMap.get(p.id) ?? null }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

/* ----- one-time migration of registrations made before programs existed ----- */

let migrated = false;
async function migrateLegacy() {
  if (migrated) return;
  const legacy = (await listKeys("participants/")).filter((k) => /^participants\/[0-9a-f-]{36}\.json$/i.test(k));
  if (legacy.length) {
    const programs = await readPrograms();
    const target =
      programs.length > 0
        ? programs[programs.length - 1]
        : await createProgram({ name: process.env.EVENT_NAME || "Dastur 1", date: "", description: "" });
    for (const k of legacy) {
      const old = await readJson<Omit<Participant, "programId"> & { birthDate?: string }>(k);
      const id = idOf(k);
      if (old) {
        const { birthDate: _bd, ...rest } = old;
        void _bd;
        const p: Participant = { ...rest, programId: target.id };
        await writeJson(pKey(target.id, id), p);
        await writeJson(ticketKey(id), { programId: target.id });
        await writeJson(phoneKey(target.id, p.phone), { id });
        const c = await readJson<CheckIn>(`checkins/${id}.json`);
        if (c) await writeJson(cKey(target.id, id), c);
        await removeKey(`checkins/${id}.json`).catch(() => {});
        await removeKey(`phones/${p.phone.replace(/[^\d]/g, "")}.json`).catch(() => {});
      }
      await removeKey(k);
    }
  }
  migrated = true;
}
