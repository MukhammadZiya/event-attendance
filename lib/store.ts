import "server-only";
import { randomUUID, randomBytes } from "crypto";
import { db } from "./db";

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
  registeredAt: string;
};

export type CheckIn = { id: string; checkedInAt: string };
export type ParticipantRow = Participant & { checkedInAt: string | null };

/*
  Redis hashes (all under the "ea:" prefix):
    programs          pid -> Program JSON
    tickets           participantId -> pid
    p:<pid>           participantId -> Participant JSON
    c:<pid>           participantId -> check-in time (HSETNX = first scan wins)
    phone:<pid>       phone digits -> participantId (one registration per phone per program)
*/
const PROGRAMS = "programs";
const TICKETS = "tickets";
const P = (pid: string) => `p:${pid}`;
const C = (pid: string) => `c:${pid}`;
const PHONE = (pid: string) => `phone:${pid}`;

const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);
const isPid = (id: string) => /^[a-z0-9]{4,16}$/.test(id);
const digits = (phone: string) => phone.replace(/[^\d]/g, "");
const parse = <T>(s: string | null | undefined): T | null => {
  if (!s) return null;
  try { return JSON.parse(s) as T; } catch { return null; }
};

export function normalizePhone(phone: string) {
  const trimmed = phone.trim();
  return (trimmed.startsWith("+") ? "+" : "") + digits(trimmed);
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
  await db.hset(PROGRAMS, { [program.id]: JSON.stringify(program) });
  return program;
}

export async function getProgram(pid: string): Promise<Program | null> {
  if (!isPid(pid)) return null;
  return parse<Program>(await db.hget(PROGRAMS, pid));
}

export async function updateProgram(pid: string, patch: Partial<Pick<Program, "name" | "date" | "description" | "open">>) {
  const p = await getProgram(pid);
  if (!p) return null;
  const updated = { ...p, ...patch, id: p.id };
  await db.hset(PROGRAMS, { [pid]: JSON.stringify(updated) });
  return updated;
}

export async function deleteProgram(pid: string) {
  if (!isPid(pid)) return;
  const ids = Object.keys(await db.hgetall(P(pid)));
  if (ids.length) await db.hdel(TICKETS, ...ids);
  await db.del(P(pid), C(pid), PHONE(pid));
  await db.hdel(PROGRAMS, pid);
}

async function readPrograms(): Promise<Program[]> {
  const all = await db.hgetall(PROGRAMS);
  return Object.values(all)
    .map((v) => parse<Program>(v))
    .filter((p): p is Program => !!p)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listPrograms(): Promise<ProgramSummary[]> {
  const programs = await readPrograms();
  const counts = await db.hlenMany(programs.flatMap((p) => [P(p.id), C(p.id)]));
  return programs.map((p, i) => ({ ...p, registered: counts[2 * i] ?? 0, checkedIn: counts[2 * i + 1] ?? 0 }));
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
  const fullName = input.fullName.trim().replace(/\s+/g, " ");

  const existingId = await db.hget(PHONE(pid), digits(phone));
  if (existingId) {
    const p = parse<Participant>(await db.hget(P(pid), existingId));
    if (p) {
      if (normName(p.fullName) !== normName(fullName)) return { ok: false, error: "phoneTaken" };
      const updated: Participant = { ...p, attending: input.attending, phone, fullName };
      await db.hset(P(pid), { [p.id]: JSON.stringify(updated) });
      return { ok: true, participant: updated, existing: true };
    }
  }
  const participant: Participant = {
    id: randomUUID(),
    programId: pid,
    fullName,
    phone,
    attending: input.attending,
    registeredAt: new Date().toISOString(),
  };
  if (existingId) {
    // Phone mapping left over from a deleted registration: take it over.
    await db.hset(PHONE(pid), { [digits(phone)]: participant.id });
  } else if (!(await db.hsetnx(PHONE(pid), digits(phone), participant.id))) {
    // Someone registered this phone a moment ago (double tap / two devices).
    return { ok: false, error: "phoneTaken" };
  }
  await db.hset(P(pid), { [participant.id]: JSON.stringify(participant) });
  await db.hset(TICKETS, { [participant.id]: pid });
  return { ok: true, participant, existing: false };
}

export async function getParticipant(id: string): Promise<Participant | null> {
  if (!isUuid(id)) return null;
  const pid = await db.hget(TICKETS, id);
  if (!pid) return null;
  return parse<Participant>(await db.hget(P(pid), id));
}

export async function getCheckIn(p: Participant): Promise<CheckIn | null> {
  const t = await db.hget(C(p.programId), p.id);
  return t ? { id: p.id, checkedInAt: t } : null;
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
  const now = new Date().toISOString();
  if (await db.hsetnx(C(pid), id, now)) return { status: "checked_in", participant, checkedInAt: now };
  return { status: "already", participant, checkedInAt: (await db.hget(C(pid), id)) ?? now };
}

export async function undoCheckIn(pid: string, id: string) {
  if (!isPid(pid) || !isUuid(id)) return;
  await db.hdel(C(pid), id);
}

export async function deleteParticipant(pid: string, id: string) {
  const p = await getParticipant(id);
  if (!p || p.programId !== pid) return;
  await db.hdel(C(pid), id);
  await db.hdel(PHONE(pid), digits(p.phone));
  await db.hdel(TICKETS, id);
  await db.hdel(P(pid), id);
}

export async function listParticipants(pid: string): Promise<ParticipantRow[]> {
  if (!isPid(pid)) return [];
  const [ps, cs] = await Promise.all([db.hgetall(P(pid)), db.hgetall(C(pid))]);
  return Object.values(ps)
    .map((v) => parse<Participant>(v))
    .filter((p): p is Participant => !!p)
    .map((p) => ({ ...p, checkedInAt: cs[p.id] ?? null }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}
