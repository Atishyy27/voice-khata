// Who visited, in plain words: npx tsx --env-file=.env.local scripts/who.ts [hours] [watch]. Tests and script calls are left out.
import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL ?? "");
const hours = Number(process.argv[2]) || 6, watch = process.argv[3] === "watch";
const told = new Set<string>();
async function look(since: Date, quietFor: number) {
  const rows = await sql`
    SELECT session, min(at) AS a, extract(epoch FROM max(at) - min(at))::int AS secs, extract(epoch FROM now() - max(at))::int AS idle,
      max((props->>'w')::int) AS w, max(props->>'from') AS came, bool_or(props->>'me' = 'true') AS me,
      count(*) FILTER (WHERE ev = 'turn') AS turns, count(*) FILTER (WHERE ev = 'client_press') AS spoke,
      count(*) FILTER (WHERE ev = 'turn' AND reply IN ('again', 'help', 'kh_help', 'unknown')) AS missed,
      count(*) FILTER (WHERE ev IN ('error', 'client_js_error', 'client_mic_error', 'client_turn_timeout')) AS errors,
      count(*) FILTER (WHERE ev = 'client_rage') AS rage,
      max((props->>'n')::int) FILTER (WHERE ev = 'client_tour' AND props->>'what' IN ('write', 'give', 'ask', 'remind', 'run')) AS step,
      bool_or(ev = 'client_tour' AND props->>'what' = 'done') AS done,
      string_agg(DISTINCT lang, ',') AS langs, (array_agg(props->>'page' ORDER BY at DESC) FILTER (WHERE props->>'page' <> ''))[1] AS last_page
    FROM vk_events WHERE at > ${since.toISOString()}::timestamptz AND session IS NOT NULL GROUP BY session
    HAVING bool_or(ev IN ('client_visible', 'client_page_load', 'client_land')) AND NOT coalesce(bool_or(props->>'bot' = 'true'), false) ORDER BY 2`;
  for (const r of rows) {
    if (told.has(r.session) || r.idle < quietFor) continue;
    told.add(r.session);
    const at = new Date(r.a).toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata" });
    console.log(`${at} ${r.me ? "YOU" : "visitor"} ${r.session.slice(0, 6)} | ${r.w && r.w < 700 ? "phone" : "laptop"} ${r.w ?? "?"} px | from ${r.came ?? "unknown"} | stayed ${r.secs} s | tour ${r.done ? "finished" : r.step == null ? "not started" : "left at step " + (r.step + 1)} | held to speak ${r.spoke}, turns ${r.turns}, not understood ${r.missed}, errors ${r.errors}, rage taps ${r.rage} | ${r.langs || "-"} | last page ${r.last_page ?? "-"}`);
  }
}
async function main() {
  if (!watch) return look(new Date(Date.now() - hours * 3600_000), 0);
  const since = new Date();
  for (;;) { await look(since, 40).catch((e) => console.error("could not read: " + String(e).slice(0, 80))); await new Promise((r) => setTimeout(r, 40_000)); } // told once, 40 s after they stop
}
main().then(() => process.exit(0), (e) => { console.error(String(e)); process.exit(1); });
