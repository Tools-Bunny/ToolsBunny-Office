import { api, esc } from './auth';

type Me = {
  user: { id: string; email: string; full_name: string | null };
  memberships: { org_id: string; org_name: string; org_status: string; role: string }[];
  staff_role: string | null;
};
type Task = { id: string; employee_code: string; title: string; status: string; summary?: string | null; task_type?: string; created_at?: string; request?: { parent_task_id?: string }; errors?: { code?: string }[] };
type Approval = { id: string; task_id: string; action_type: string; action_summary: string; action_params: Record<string, any>; params_hash: string };

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const today = () => { const d = new Date(); return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()].toUpperCase()} ${d.getFullYear()}`; };
const human = (s: string) => { const t = s.replace(/[_.]+/g, ' ').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };

function mapState(tasks: Task[], appr: Approval[]) {
  const owner = new Map(tasks.map(t => [t.id, t.employee_code]));
  return {
    tasks: tasks.map(t => ({ id: t.id, parent: t.request?.parent_task_id || '', employee_code: t.employee_code, title: esc(t.title), status: t.status,
      summary: esc(t.summary || ''), type: t.task_type || '', created: t.created_at || '', err: String(t.errors?.[0]?.code || '').replace(/[^a-z_]/g, '') })),
    approvals: appr.map(a => {
      const amount = typeof a.action_params?.amount === 'number' ? '₹' + a.action_params.amount.toLocaleString('en-IN') : '';
      const why = typeof a.action_params?.reason === 'string' ? a.action_params.reason : 'This action needs your approval.';
      return { id: a.id, hash: a.params_hash,
        a: [(owner.get(a.task_id) || 'ARJUN').toLowerCase(), esc(human(a.action_type)), esc(a.action_summary), esc(amount), esc(why)] };
    }),
  };
}

export class NoOffice extends Error {}

/** Loads everything the Office screens need and exposes it to the render engine as window.TB.
 *  Text that the engine puts into innerHTML is escaped here once. */
export async function loadOffice(wanted: string | null) {
  const me = await api<Me>('/v1/me');
  const mem = me.memberships.filter(m => m.org_status !== 'closed');
  let org = mem.find(m => m.org_id === wanted) || mem[0];
  let orgId = org?.org_id, orgName = org?.org_name;
  if (!org && me.staff_role && wanted) {            // ToolsBunny staff previewing a client's office
    const o = await api<{ id: string; name: string }>(`/v1/admin/orgs/${encodeURIComponent(wanted)}`);
    orgId = o.id; orgName = o.name;
  }
  if (!orgId || !orgName) throw new NoOffice('No office is set up for this account yet.');
  const base = `/v1/orgs/${orgId}`;
  const [work, tasks, appr] = await Promise.all([
    api<{ code: string; enabled: boolean }[]>(`${base}/workforce`),
    api<Task[]>(`${base}/tasks?limit=100`),
    api<Approval[]>(`${base}/approvals?status=pending&limit=100`),
  ]);
  const name = me.user.full_name || me.user.email.split('@')[0];
  const first = name.trim().split(/\s+/)[0];
  window.TB = {
    org: esc(orgName), ORG: esc(orgName.toUpperCase()), user: esc(name), first: esc(first),
    initial: esc((orgName[0] || 'O').toUpperCase()), today: today(),
    hired: new Set(work.filter(w => w.enabled).map(w => w.code).concat('ARJUN')),
    ...mapState(tasks, appr),
    load: async () => {
      const [t2, a2] = await Promise.all([api<Task[]>(`${base}/tasks?limit=100`), api<Approval[]>(`${base}/approvals?status=pending&limit=100`)]);
      return mapState(t2, a2);
    },
    createTask: (employee_code: string, title: string) =>
      api(`${base}/tasks`, { method: 'POST', body: { employee_code, task_type: 'general', title: title.slice(0, 200), request: { text: title } } }),
    decide: (id: string, decision: 'approved' | 'rejected', params_hash: string, reason?: string) =>
      api(`${base}/approvals/${id}/decision`, { method: 'POST', body: { decision, params_hash, ...(reason ? { reason } : {}) } }),
  };
  return { org: esc(orgName), user: esc(name) };
}

/** The static markup of the Office page (identical to the demo, with the company name filled in). */
export const shellHtml = (org: string, user: string) =>
  `<div id="gate"><i></i><i></i><b></b></div>` +
  `<div id="door"><img src="/img/logo.svg" alt="ToolsBunny" style="height:56px"><p style="color:var(--l);font-weight:700;letter-spacing:.1em;font-size:12px">HIRE DIGITAL EMPLOYEES. RUN YOUR BUSINESS SMARTER.</p>` +
  `<h1>Your digital office<br><span style="color:var(--l)">${org}</span></h1>` +
  `<div id="row" style="display:flex;flex-wrap:wrap;justify-content:center;gap:7px;margin:30px 0"></div>` +
  `<button class="go" style="padding:17px 36px;font-size:17px" onclick="gate('Reception');door.className='x'">Enter your office →</button>` +
  `<p class="m">Signed in as ${user}.</p></div>` +
  `<aside id="a"></aside><main><header id="h"></header><div id="x"></div></main>`;
