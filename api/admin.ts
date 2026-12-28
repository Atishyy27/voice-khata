import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { neon } from "@neondatabase/serverless";
import { ensureTable } from "./_lib/telemetry";

type Row = Record<string, unknown>;
const num = (v: unknown) => (v == null ? null : Math.round(Number(v)));

function authorized(token: string | null): boolean {
  const want = process.env.ADMIN_TOKEN;
  if (!want || !token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function windowStats(url: string, hours: number) {
  const sql = neon(url);
  await ensureTable(sql);
  const since = new Date(Date.now() - hours * 3600_000).toISOString();
  const like = "client\\_%";
  const [[t], [lat], langs, clients, errors] = (await Promise.all([
    sql`
      SELECT
        count(DISTINCT session) FILTER (WHERE ev = 'connect') AS sessions,
        count(*) FILTER (WHERE ev = 'turn') AS turns,
        count(*) FILTER (WHERE ev = 'error') AS errors,
        count(*) FILTER (WHERE ev = 'barge_in') AS barge_ins
      FROM vk_events WHERE at >= ${since}::timestamptz`,
    sql`
      SELECT
        percentile_cont(0.5) WITHIN GROUP (ORDER BY first_audio_ms) FILTER (WHERE ev = 'said') AS fa_p50,
        percentile_cont(0.9) WITHIN GROUP (ORDER BY first_audio_ms) FILTER (WHERE ev = 'said') AS fa_p90,
        percentile_cont(0.5) WITHIN GROUP (ORDER BY stt_ms) FILTER (WHERE ev = 'turn') AS stt_p50,
        percentile_cont(0.9) WITHIN GROUP (ORDER BY stt_ms) FILTER (WHERE ev = 'turn') AS stt_p90,
        percentile_cont(0.5) WITHIN GROUP (ORDER BY parse_ms) FILTER (WHERE ev = 'turn') AS parse_p50,
        percentile_cont(0.9) WITHIN GROUP (ORDER BY parse_ms) FILTER (WHERE ev = 'turn') AS parse_p90,
        percentile_cont(0.5) WITHIN GROUP (ORDER BY tts_ms) FILTER (WHERE ev = 'said') AS tts_p50,
        percentile_cont(0.9) WITHIN GROUP (ORDER BY tts_ms) FILTER (WHERE ev = 'said') AS tts_p90
      FROM vk_events WHERE at >= ${since}::timestamptz`,
    sql`
      SELECT lang, count(*) AS n FROM vk_events
      WHERE ev = 'turn' AND lang IS NOT NULL AND at >= ${since}::timestamptz
      GROUP BY lang ORDER BY n DESC`,
    sql`
      SELECT ev, count(*) AS n FROM vk_events
      WHERE ev LIKE ${like} AND at >= ${since}::timestamptz
      GROUP BY ev ORDER BY n DESC`,
    sql`
      SELECT at, error, props->>'stage' AS stage FROM vk_events
      WHERE ev = 'error' AND at >= ${since}::timestamptz
      ORDER BY at DESC LIMIT 20`,
  ])) as Row[][];

  return {
    sessions: num(t.sessions),
    turns: num(t.turns),
    errors: num(t.errors),
    bargeIns: num(t.barge_ins),
    firstAudioMs: { p50: num(lat.fa_p50), p90: num(lat.fa_p90) },
    sttMs: { p50: num(lat.stt_p50), p90: num(lat.stt_p90) },
    parseMs: { p50: num(lat.parse_p50), p90: num(lat.parse_p90) },
    ttsMs: { p50: num(lat.tts_p50), p90: num(lat.tts_p90) },
    languages: langs.map((r) => ({ lang: String(r.lang), turns: num(r.n) })),
    clientEvents: clients.map((r) => ({ ev: String(r.ev), count: num(r.n) })),
    lastErrors: errors.map((r) => ({
      at: new Date(r.at as string).toISOString(),
      error: (r.error as string) ?? null,
      stage: (r.stage as string) ?? null,
    })),
  };
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const token = new URL(req.url ?? "/", "http://localhost").searchParams.get("token");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (!authorized(token)) {
    res.statusCode = 401;
    return res.end(JSON.stringify({ error: "unauthorized" }));
  }
  try {
    const url = process.env.DATABASE_URL ?? "";
    const visit = new URL(req.url ?? "/", "http://localhost").searchParams.get("visit");
    if (visit === "list") {
      const sql = neon(url);
      await ensureTable(sql);
      // A real visit opened a page and was not one of our tests; ?all=1 shows everything.
      const all = new URL(req.url ?? "/", "http://localhost").searchParams.get("all") === "1";
      const rows = await sql`
        SELECT session, min(at) AS start, extract(epoch FROM max(at) - min(at))::int AS secs, max(lang) AS lang,
          max(props->>'w') FILTER (WHERE ev IN ('client_page_load', 'client_land', 'client_visible')) AS w,
          max(props->>'from') AS came_from, bool_or(props->>'me' = 'true') AS me,
          count(*) FILTER (WHERE ev = 'client_press') AS spoke,
          max((props->>'n')::int) FILTER (WHERE ev = 'client_tour' AND props->>'what' IN ('write', 'give', 'ask', 'remind', 'run')) AS tour_step,
          bool_or(ev = 'client_tour' AND props->>'what' = 'done') AS tour_done,
          count(*) FILTER (WHERE ev = 'turn') AS turns,
          count(*) FILTER (WHERE ev = 'turn' AND reply IN ('again', 'help', 'kh_help', 'unknown')) AS missed,
          count(*) FILTER (WHERE ev IN ('error', 'client_js_error', 'client_mic_error', 'client_turn_timeout')) AS errors,
          count(*) FILTER (WHERE ev = 'client_rage') AS rage,
          percentile_cont(0.5) WITHIN GROUP (ORDER BY first_audio_ms) FILTER (WHERE ev = 'said') AS answer_ms,
          (array_agg(props->>'reason' ORDER BY at DESC) FILTER (WHERE ev = 'client_left'))[1] AS left_at
        FROM vk_events WHERE session IS NOT NULL GROUP BY session
        HAVING ${all} OR (bool_or(ev IN ('client_visible', 'client_page_load', 'client_land')) AND NOT coalesce(bool_or(props->>'bot' = 'true'), false))
        ORDER BY start DESC LIMIT 100`;
      const said = await sql`SELECT at, session, lang, props->>'said' AS said FROM vk_events WHERE ev = 'report' ORDER BY at DESC LIMIT 50`;
      res.statusCode = 200;
      return res.end(JSON.stringify({ visits: rows, said }));
    }
    if (visit) {
      const sql = neon(url);
      await ensureTable(sql);
      // "last" is the newest visit. Steps only: what was said is never stored.
      const rows = await sql`
        SELECT at, session, ev, kind, reply, stt_ms, parse_ms, first_audio_ms, model, error, props FROM vk_events
        WHERE session = COALESCE(NULLIF(${visit}, 'last'), (SELECT session FROM vk_events WHERE ev = 'hello' ORDER BY at DESC LIMIT 1))
        ORDER BY at, id LIMIT 500`;
      res.statusCode = 200;
      return res.end(JSON.stringify(rows));
    }
    const [day, week] = await Promise.all([windowStats(url, 24), windowStats(url, 24 * 7)]);
    const body = { generatedAt: new Date().toISOString(), "24h": day, "7d": week };
    res.statusCode = 200;
    return res.end(JSON.stringify(body));
  } catch (e) {
    console.error(JSON.stringify({ ev: "admin_error", message: e instanceof Error ? e.message : String(e) }));
    res.statusCode = 500;
    return res.end(JSON.stringify({ error: "query_failed" }));
  }
}
