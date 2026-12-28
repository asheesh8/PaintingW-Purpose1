// Review request texts.
// Once a day at about 6 PM Eastern (Vercel cron in vercel.json), this finds JobTread jobs that were
// closed in the last few days and texts each customer a thank-you picture and the Google review link
// (www.pwpvt.com/review), from the same Twilio number as the lead alerts (TWILIO_FROM).
//   - Customers whose "Customer Type" is Homeowner (or blank) get the home text and picture; Business Owner
//     and any other type get the commercial one.
//   - Each phone number gets one review request ever: before sending, Twilio's own message history is
//     checked for an earlier one to that number.
//   - At most REVIEW_MONTHLY_CAP (default 30) a calendar month.
//   - After a send, a comment is added to the job in JobTread so the team can see it went out.
// Needs JOBTREAD_GRANT_KEY and the TWILIO_* variables. Set REVIEW_REQUESTS=off to pause it.
//
// The cron call carries "Authorization: Bearer CRON_SECRET". For testing, ?key=REVIEW_ADMIN_KEY also works:
//   ?key=...&dry=1                       list who would get a text now, send nothing
//   ?key=...&test=home|business&to=+1...&name=First   send one sample text to that number only

const SITE = 'https://www.pwpvt.com';
const REVIEW_URL = `${SITE}/review`;
const LOOKBACK_DAYS = Number(process.env.REVIEW_LOOKBACK_DAYS || 3);
const MONTHLY_CAP = Number(process.env.REVIEW_MONTHLY_CAP || 30);
const MARK = 'pwpvt.com/review'; // every review text contains this, so Twilio history shows who already got one

const TEXTS = {
  home: (first) => `Hi ${first}, it's Gabe from Painting With Purpose. We hope we impressed you! We loved working on your home. In our line of work a review means a ton, and your honest feedback helps us keep getting better. Would you leave us a quick one? ${REVIEW_URL}\n\nReply STOP to opt out.`,
  business: (first) => `Hi ${first}, it's Gabe from Painting With Purpose. Thanks for trusting us with your property, we really enjoyed working with your team. If you have a minute, a quick Google review helps a ton and your honest feedback helps us keep getting better. ${REVIEW_URL}\n\nReply STOP to opt out.`,
};
const PICTURES = { home: `${SITE}/assets/review/home.jpg`, business: `${SITE}/assets/review/business.jpg` };

// ---------- JobTread ----------
async function pave(query) {
  const r = await fetch('https://api.jobtread.com/pave', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: { $: { grantKey: String(process.env.JOBTREAD_GRANT_KEY).trim().replace(/^["']|["']$/g, '') }, ...query } }),
  });
  const text = await r.text();
  let j = null;
  try { j = JSON.parse(text); } catch (e) { /* not JSON */ }
  if (!r.ok || !j) throw new Error(`jobtread ${r.status} ${text.slice(0, 400)}`);
  return j;
}

async function orgId() {
  if (process.env.JOBTREAD_ORG_ID) return process.env.JOBTREAD_ORG_ID;
  const g = await pave({ currentGrant: { user: { memberships: { nodes: { organization: { id: {} } } } } } });
  const orgs = ((((g.currentGrant || {}).user || {}).memberships || {}).nodes || []).map((n) => n.organization).filter(Boolean);
  if (orgs.length !== 1) throw new Error(`jobtread: grant sees ${orgs.length} organizations, set JOBTREAD_ORG_ID`);
  return orgs[0].id;
}

const CFV = { customFieldValues: { $: { size: 10 }, nodes: { value: {}, customField: { name: {} } } } };
const CONTACT = { id: {}, name: {}, ...CFV };

async function closedJobs(since) {
  const id = await orgId();
  const out = [];
  let page = null;
  for (let i = 0; i < 20; i++) {
    const q = await pave({
      organization: {
        $: { id },
        jobs: {
          $: { size: 20, where: ['closedOn', '>=', since], ...(page ? { page } : {}) },
          nextPage: {},
          nodes: {
            id: {}, name: {}, number: {}, closedOn: {},
            location: {
              id: {}, address: {}, contact: CONTACT,
              account: { id: {}, name: {}, ...CFV },
            },
          },
        },
      },
    });
    const jobs = (q.organization || {}).jobs || {};
    out.push(...(jobs.nodes || []));
    page = jobs.nextPage;
    if (!page) break;
  }
  return out;
}

const fieldValue = (node, re) => {
  const v = (((node || {}).customFieldValues || {}).nodes || []).find((n) => re.test(((n.customField || {}).name) || ''));
  return v ? (Array.isArray(v.value) ? v.value.join(', ') : String(v.value || '')) : '';
};

function toE164(raw) {
  const d = String(raw || '').replace(/\D/g, '');
  if (d.length === 10) return `+1${d}`;
  if (d.length === 11 && d[0] === '1') return `+${d}`;
  return '';
}

const firstName = (name) => {
  const n = String(name || '').trim().split(/\s+/)[0] || '';
  return n ? n[0].toUpperCase() + n.slice(1) : 'there';
};

// One candidate per job: who to text, with what.
async function candidate(job) {
  const loc = job.location || {};
  const account = loc.account || {};
  let contacts = [loc.contact].filter(Boolean);
  if (!contacts.some((c) => toE164(fieldValue(c, /phone|mobile|cell/i))) && account.id) {
    contacts = contacts.concat(await accountContacts(account.id));
  }
  const contact = contacts.find((c) => toE164(fieldValue(c, /phone|mobile|cell/i))) || contacts[0] || {};
  // Homeowners (or no type set) get the home text; Business Owner and any other type get the commercial one.
  const customerType = fieldValue(account, /customer\s*type/i);
  const type = !customerType || /home/i.test(customerType) ? 'home' : 'business';
  return {
    jobId: job.id, job: [job.number, job.name].filter(Boolean).join(' '), closedOn: job.closedOn,
    customer: account.name || '', contact: contact.name || '', first: firstName(contact.name || account.name),
    phone: toE164(fieldValue(contact, /phone|mobile|cell/i)), customerType, type,
  };
}

// When the job's location has no contact with a phone, look through the customer's contacts.
async function accountContacts(accountId) {
  const q = await pave({ account: { $: { id: accountId }, contacts: { $: { size: 5 }, nodes: CONTACT } } });
  return (((q.account || {}).contacts || {}).nodes) || [];
}

async function noteOnJob(jobId, message) {
  return pave({ createComment: { $: { targetId: jobId, targetType: 'job', message }, createdComment: { id: {} } } });
}

// ---------- Twilio ----------
function twilio() {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_FROM: from } = process.env;
  if (!sid || !token || !from) throw new Error('twilio variables missing');
  return { sid, from, auth: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64') };
}

async function sentReviews(params) {
  const { sid, from, auth } = twilio();
  const qs = new URLSearchParams({ From: from, PageSize: '1000', ...params });
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json?${qs}`, { headers: { Authorization: auth } });
  if (!r.ok) throw new Error(`twilio list ${r.status} ${await r.text().catch(() => '')}`);
  const j = await r.json();
  return (j.messages || []).filter((m) => String(m.body || '').includes(MARK));
}

async function sendText(to, type, first) {
  const { sid, from, auth } = twilio();
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: auth, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: to, From: from, Body: TEXTS[type](first), MediaUrl: PICTURES[type] }).toString(),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`twilio ${r.status} ${j.message || ''}`);
  return j.sid;
}

// ---------- handler ----------
module.exports = async function handler(req, res) {
  const q = req.query || {};
  const bearer = String(req.headers.authorization || '');
  const isCron = !!process.env.CRON_SECRET && bearer === `Bearer ${process.env.CRON_SECRET}`;
  const isAdmin = !!process.env.REVIEW_ADMIN_KEY && q.key === process.env.REVIEW_ADMIN_KEY;
  if (!isCron && !isAdmin) return res.status(401).json({ ok: false });

  try {
    if (isAdmin && q.test) {
      const type = q.test === 'business' ? 'business' : 'home';
      const to = toE164(q.to);
      if (!to) return res.status(400).json({ ok: false, error: 'to= must be a US phone number' });
      const sid = await sendText(to, type, firstName(q.name));
      console.log('review test sent', type, sid);
      return res.status(200).json({ ok: true, sent: sid, type });
    }

    const dry = isAdmin && !!q.dry;
    if (process.env.REVIEW_REQUESTS === 'off' && !dry) return res.status(200).json({ ok: true, paused: true });

    const since = new Date(Date.now() - LOOKBACK_DAYS * 864e5).toISOString().slice(0, 10);
    const jobs = await closedJobs(since);
    const monthStart = new Date().toISOString().slice(0, 8) + '01';
    let used = (await sentReviews({ 'DateSent>': monthStart })).length;

    const results = [];
    const seen = new Set();
    for (const job of jobs) {
      const c = await candidate(job);
      if (!c.phone) { results.push({ ...c, action: 'skip: no phone' }); continue; }
      if (seen.has(c.phone)) { results.push({ ...c, action: 'skip: same customer as another job today' }); continue; }
      seen.add(c.phone);
      if ((await sentReviews({ To: c.phone })).length) { results.push({ ...c, action: 'skip: already asked' }); continue; }
      if (used >= MONTHLY_CAP) { results.push({ ...c, action: `skip: monthly cap of ${MONTHLY_CAP} reached` }); continue; }
      if (dry) { results.push({ ...c, action: 'would send' }); continue; }
      try {
        const sid = await sendText(c.phone, c.type, c.first);
        used++;
        results.push({ ...c, action: 'sent', sid });
        console.log('review request sent', c.jobId, c.type, sid);
        await noteOnJob(c.jobId, `Review request text sent to ${c.contact || c.customer} (${c.phone}) by the website.`)
          .catch((e) => console.error('review note failed', c.jobId, e.message));
      } catch (e) {
        results.push({ ...c, action: 'failed', error: e.message });
        console.error('review request failed', c.jobId, e.message);
      }
    }
    // Phone numbers are left out of the response and logs.
    return res.status(200).json({
      ok: true, dry, since, sentThisMonth: used, cap: MONTHLY_CAP,
      jobs: results.map(({ phone, ...r }) => ({ ...r, hasPhone: !!phone })),
    });
  } catch (e) {
    console.error('review requests failed', e.message);
    return res.status(500).json({ ok: false, error: e.message });
  }
};
