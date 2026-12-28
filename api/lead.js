// Estimate form handler.
// Each real lead goes two places at once:
//   1. the ArkiTech CRM at arkitech.dev (workspace painting-with-purpose), so we and Zach see it in the portal.
//      While the old command center is being retired, it also still goes to the old portal-lead function.
//   2. an email straight from Resend (from @pwpvt.com) to the Painting With Purpose inbox
//   3. a short text alert through Twilio, once TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM and
//      LEAD_SMS_TO (comma-separated numbers) are set in Vercel. Until then this step is skipped.
//   4. a new customer in Painting With Purpose's JobTread (customer, contact with email and phone, location,
//      and a note with the request), once JOBTREAD_GRANT_KEY is set in Vercel. Until then this step is skipped.
// Spam is dropped quietly before either: a hidden honeypot field, a minimum fill time,
// a per-IP rate limit, and a few content checks.

const PORTAL_URL = process.env.PORTAL_LEAD_URL === 'off' ? '' : (process.env.PORTAL_LEAD_URL || 'https://bnmntlqjoiqrskjkfzsv.supabase.co/functions/v1/portal-lead');
const CRM_URL = process.env.CRM_INTAKE_URL || 'https://www.arkitech.dev/api/public/intake/painting-with-purpose';
const CRM_KEY = process.env.CRM_INTAKE_KEY || '';
const LEAD_TO = (process.env.LEAD_TO || 'office@pwpvt.com').split(',').map((s) => s.trim()).filter(Boolean);
const LEAD_FROM = process.env.LEAD_FROM || 'Painting With Purpose Website <leads@pwpvt.com>';
const SMS_TO = (process.env.LEAD_SMS_TO || '').split(',').map((s) => s.trim()).filter(Boolean);
const MIN_FILL_MS = 3000;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 5;

const hits = new Map(); // best effort, per warm instance

function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > RATE_MAX;
}

const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function looksLikeSpam(lead) {
  const text = [lead.name, lead.msg, lead.timing, lead.address].join(' ');
  const links = (text.match(/https?:\/\/|www\./gi) || []).length;
  if (links > 1) return true;
  if (/<a\s|\[url=|\[link=/i.test(text)) return true;
  if (/\b(seo|backlinks?|crypto|bitcoin|casino|viagra|loan offer|guest post|rank your (site|website))\b/i.test(text)) return true;
  if (/[Ѐ-ӿ一-鿿]{6,}/.test(text)) return true; // long runs of Cyrillic or CJK
  if (lead.name && /https?:|@|\d{5,}/.test(lead.name)) return true;
  return false;
}

// Sales pitches and scams that get past the hard spam checks (SEO and review sellers, marketing
// agencies, estimating and staffing services, "do you have room for a new client" scams).
// These are not dropped, so a real lead is never lost: they still reach the inbox and the CRM,
// marked as possible spam, but they skip JobTread and the text alert.
const PITCH_STRONG = [
  /\bseo\b|search engine|top 3|first page of google|google (results|ranking|maps ranking)|rank(ing)? (higher|on google|in google)/i,
  /backlinks?|followers|engagement|digital marketing|marketing (agency|services)|social media (management|growth|marketing)/i,
  /web ?(site)? ?design|website (redesign|development|audit)|app development|lead generation|more (leads|customers|clients|jobs)/i,
  /(verified|positive|google|5[- ]star) reviews?|review writer|reviews? (service|platform)|trustpilot/i,
  /business inquiry|\bb2b\b|vendor|trade[- ]partner|takeoffs?|xactimate|estimating (services|support|capacity)|outsourc/i,
  /virtual assistant|staffing|recruit(ing|ment)|business (loan|funding)|merchant (services|processing)|line of credit/i,
  /whatsapp|telegram|wa\.me|no upfront (payment|cost)|money[- ]back/i,
  /room for a new client|short ?list|google drive|drawings and specs|open to seeing the scope|share the (files|scope|drawings)/i,
  /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|co|biz|info|me)\/\S*/i,
];
const PITCH_WEAK = [
  /i (noticed|came across|found) your|your (website|site) looks|quick question/i,
  /guarantee(d)?|\d+% off|limited time|free (audit|trial|demo)|\b\d-minute video/i,
  /local businesses|we help|we specialize|\bour (premium )?services|fully done for you/i,
  /reach me (via|through|at) (my )?(e-?mail|\S+@)|contact me (via|through) (my )?e-?mail/i,
];
const PITCH_DOMAIN = /(marketing|seo|digital|media|agency|leads|growth|hiring|staffing|estimating|bids|consult|webdesign|websolutions)/i;

function pitchCheck(lead) {
  const text = [lead.msg, lead.timing, lead.heard, lead.name].join(' ');
  const reasons = [];
  let score = 0;
  for (const re of PITCH_STRONG) if (re.test(text)) { score += 2; reasons.push(text.match(re)[0].trim().slice(0, 40)); }
  for (const re of PITCH_WEAK) if (re.test(text)) { score += 1; reasons.push(text.match(re)[0].trim().slice(0, 40)); }
  if (/\S+@\S+\.\w+/.test(lead.msg || '')) { score += 1; reasons.push('email address in message'); }
  const domain = (lead.email.split('@')[1] || '');
  if (PITCH_DOMAIN.test(domain)) { score += 2; reasons.push(`email domain ${domain}`); }
  if (/^(sales|marketing|staffing|seo|leads|growth|partnerships?)@/i.test(lead.email)) { score += 1; reasons.push('sales mailbox'); }
  const digits = lead.phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  if (/^(\d)\1{9}$/.test(digits) || /^(1234567890|0123456789)$/.test(digits)) { score += 2; reasons.push('fake phone'); }
  const zip = (lead.address.match(/\b\d{5}\b/) || [])[0];
  if ((zip && !/^05/.test(zip)) || /^(n\/?a|none|-)$/i.test(lead.address.trim())) { score += 1; reasons.push('address outside Vermont'); }
  return { flagged: score >= 2, score, reasons };
}

function emailHtml(lead) {
  const row = (label, value) => value
    ? `<tr><td style="padding:10px 0;border-bottom:1px solid #e6edf2;color:#5b6b78;font-size:13px;width:140px;vertical-align:top">${esc(label)}</td>` +
      `<td style="padding:10px 0;border-bottom:1px solid #e6edf2;color:#14202b;font-size:15px;vertical-align:top">${value}</td></tr>`
    : '';
  const tel = lead.phone.replace(/[^\d+]/g, '');
  const rows = [
    row('Name', esc(lead.name)),
    row('Email', `<a href="mailto:${esc(lead.email)}" style="color:#105677">${esc(lead.email)}</a>`),
    row('Phone', lead.phone ? `<a href="tel:${esc(tel)}" style="color:#105677">${esc(lead.phone)}</a>` : ''),
    row('Address', esc(lead.address)),
    row('Service', esc(lead.service)),
    row('Timing', esc(lead.timing)),
    row('Heard about us', esc(lead.heard)),
  ].join('');
  const project = lead.msg
    ? `<p style="margin:24px 0 6px;color:#5b6b78;font-size:13px">About the project</p>` +
      `<p style="margin:0;padding:14px 16px;background:#f3f7fa;border-radius:6px;color:#14202b;font-size:15px;line-height:1.5;white-space:pre-wrap">${esc(lead.msg)}</p>`
    : '';
  const btn = (href, label, solid) =>
    `<a href="${href}" style="display:inline-block;margin:0 8px 8px 0;padding:11px 18px;border-radius:6px;font-size:14px;font-weight:600;text-decoration:none;` +
    (solid ? 'background:#105677;color:#ffffff' : 'background:#ffffff;color:#105677;border:1px solid #105677') + `">${label}</a>`;
  return `<!doctype html><html><body style="margin:0;padding:0;background:#eef3f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3f6;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:10px;overflow:hidden">
<tr><td style="background:#105677;padding:22px 28px">
<p style="margin:0;color:#68ABE4;font-size:12px;letter-spacing:.08em;text-transform:uppercase">${lead.pitch ? 'Possible spam or sales pitch' : 'New estimate request'}</p>
<p style="margin:6px 0 0;color:#ffffff;font-size:22px;font-weight:600">${esc(lead.name)}${lead.service ? ` <span style="font-weight:400;color:#cfe3f3">· ${esc(lead.service)}</span>` : ''}</p>
</td></tr>
<tr><td style="padding:24px 28px 8px">
${lead.pitch ? `<p style="margin:0 0 16px;padding:12px 14px;background:#fff4e5;border-radius:6px;color:#7a4b00;font-size:13px;line-height:1.5">This looks like a sales pitch or spam (${esc(lead.pitch.join(', '))}), so it was not added to JobTread. If it is a real customer, reply as usual.</p>` : ''}
${btn(`mailto:${esc(lead.email)}?subject=${encodeURIComponent('Your painting estimate request')}`, 'Reply by email', true)}${lead.phone ? btn(`tel:${esc(tel)}`, 'Call', false) + btn(`sms:${esc(tel)}`, 'Text', false) : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px">${rows}</table>
${project}
</td></tr>
<tr><td style="padding:20px 28px 26px;color:#8a98a4;font-size:12px;line-height:1.5">
Sent from the estimate form on pwpvt.com${lead.source ? ` (${esc(lead.source)})` : ''}. Also saved in your client portal.<br>Hit reply to answer ${esc(lead.name.split(' ')[0] || 'them')} directly.
</td></tr>
</table></td></tr></table></body></html>`;
}

function emailText(lead) {
  return [
    lead.pitch ? `POSSIBLE SPAM OR SALES PITCH (${lead.pitch.join(', ')}). Not added to JobTread.\n` : null,
    `New estimate request from ${lead.name}`, '',
    `Email: ${lead.email}`, `Phone: ${lead.phone}`,
    lead.address ? `Address: ${lead.address}` : null, lead.service ? `Service: ${lead.service}` : null,
    lead.timing ? `Timing: ${lead.timing}` : null, lead.heard ? `Heard about us: ${lead.heard}` : null,
    lead.msg ? `\nAbout the project:\n${lead.msg}` : null, '',
    'Sent from the estimate form on pwpvt.com. Reply to this email to answer them directly.',
  ].filter((l) => l !== null).join('\n');
}

async function sendEmail(lead) {
  if (!process.env.RESEND_API_KEY) return { ok: false, error: 'RESEND_API_KEY not set' };
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: LEAD_FROM,
      to: LEAD_TO,
      reply_to: lead.email,
      subject: `${lead.pitch ? 'Possible spam: ' : 'New estimate request: '}${lead.name}${lead.service ? ` (${lead.service})` : ''}`,
      html: emailHtml(lead),
      text: emailText(lead),
    }),
  });
  return { ok: r.ok, error: r.ok ? null : `resend ${r.status} ${await r.text().catch(() => '')}` };
}

async function sendSms(lead) {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_FROM: from } = process.env;
  if (!sid || !token || !from || !SMS_TO.length) return { ok: false, skipped: true };
  const body = clip([
    `New PWP estimate request: ${lead.name}`,
    lead.service && lead.service, lead.phone, lead.address,
    'Details in office@pwpvt.com',
  ].filter(Boolean).join('\n'), 600);
  const auth = 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64');
  const results = await Promise.all(SMS_TO.map((to) => fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: auth, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: to, From: from, Body: body }).toString(),
  }).then(async (r) => (r.ok ? null : `twilio ${r.status} ${await r.text().catch(() => '')}`))));
  const errors = results.filter(Boolean);
  return { ok: !errors.length, error: errors.join('; ') || null };
}

// JobTread's API (Pave) takes one JSON query per POST, with the grant key inside the query.
const JT_URL = 'https://api.jobtread.com/pave';
let jtSetup = null; // { orgId, emailField, phoneField }, cached per warm instance

async function pave(query) {
  const r = await fetch(JT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: { $: { grantKey: String(process.env.JOBTREAD_GRANT_KEY).trim().replace(/^["']|["']$/g, "") }, ...query } }),
  });
  const text = await r.text();
  let j = null;
  try { j = JSON.parse(text); } catch (e) { /* not JSON */ }
  if (!r.ok || !j) throw new Error(`jobtread ${r.status} ${text.slice(0, 300)}`);
  return j;
}

async function jobTreadSetup() {
  if (jtSetup) return jtSetup;
  let orgId = process.env.JOBTREAD_ORG_ID || '';
  if (!orgId) {
    const g = await pave({ currentGrant: { user: { memberships: { nodes: { organization: { id: {}, name: {} } } } } } });
    const orgs = ((((g.currentGrant || {}).user || {}).memberships || {}).nodes || []).map((n) => n.organization).filter(Boolean);
    if (orgs.length !== 1) throw new Error(`jobtread: grant sees ${orgs.length} organizations, set JOBTREAD_ORG_ID`);
    orgId = orgs[0].id;
  }
  // Contact email and phone are custom fields in JobTread, so find their ids by name.
  // Also read every field's options and whether it is required, so required fields
  // (such as a "Customer Type" choice on customers) can be filled in.
  const basic = { id: {}, name: {}, targetType: {}, type: {} };
  const full = { ...basic, options: {}, minValuesRequired: {}, maxValuesAllowed: {}, defaultValue: {} };
  const list = async (fields) => {
    const f = await pave({ organization: { $: { id: orgId }, id: {}, customFields: { $: { size: 100 }, nodes: fields } } });
    return ((f.organization || {}).customFields || {}).nodes || [];
  };
  const all = await list(full).catch(() => list(basic));
  const contactFields = all.filter((n) => /^customerContact$/i.test(n.targetType || '')); // not vendorContact
  const pick = (re) => (contactFields.find((n) => re.test(n.name || '')) || {}).id || null;
  const required = (re) => all.filter((n) => re.test(n.targetType || '') && Number(n.minValuesRequired) > 0);
  jtSetup = {
    orgId, emailField: pick(/e-?mail/i), phoneField: pick(/phone|mobile|cell/i),
    accountRequired: required(/^(customer|account)$/i),
    contactRequired: required(/^customerContact$/i),
    locationRequired: required(/location/i),
  };
  if (jtSetup.accountRequired.length || jtSetup.contactRequired.length || jtSetup.locationRequired.length) {
    console.log('jobtread required fields', JSON.stringify(
      [...jtSetup.accountRequired, ...jtSetup.contactRequired, ...jtSetup.locationRequired]
        .map((n) => ({ name: n.name, targetType: n.targetType, type: n.type, options: n.options }))));
  }
  return jtSetup;
}

// A value for a required custom field: the option that best matches the lead (commercial or
// residential work, a website source), else the field's default, else its first option, else plain text.
function requiredValue(field, lead) {
  const opts = Array.isArray(field.options) ? field.options.map((o) => (typeof o === 'string' ? o : (o && (o.name || o.value || o.label)) || '')).filter(Boolean) : [];
  const hints = [
    /commercial/i.test(lead.service) ? /commercial|business/i : /residential|homeowner|home/i,
    /web|online|internet/i, /new|lead/i,
  ];
  let value = '';
  for (const re of hints) { value = opts.find((o) => re.test(o)); if (value) break; }
  if (!value && field.defaultValue) value = field.defaultValue;
  if (!value && opts.length) value = opts[0];
  if (!value) value = /source|how/i.test(field.name) ? 'Website' : 'Website lead';
  return Number(field.maxValuesAllowed) > 1 && !Array.isArray(value) ? [value] : value;
}

function requiredMap(fields, lead) {
  const out = {};
  for (const f of fields) out[f.id] = requiredValue(f, lead);
  return out;
}

async function sendJobTread(lead, note) {
  if (!process.env.JOBTREAD_GRANT_KEY) return { ok: false, skipped: true };
  const { orgId, emailField, phoneField, accountRequired, contactRequired, locationRequired } = await jobTreadSetup();
  const a = await pave({
    createAccount: {
      $: { organizationId: orgId, name: lead.name, type: 'customer', suffixIfNecessary: true, customFieldValues: requiredMap(accountRequired, lead) },
      createdAccount: { id: {} },
    },
  });
  const accountId = a.createAccount.createdAccount.id;
  const cf = requiredMap(contactRequired, lead);
  if (emailField) cf[emailField] = lead.email;
  if (phoneField) cf[phoneField] = lead.phone;
  const c = await pave({
    createContact: { $: { accountId, name: lead.name, customFieldValues: cf }, createdContact: { id: {} } },
  });
  const contactId = c.createContact.createdContact.id;
  const extras = [];
  if (lead.address) {
    extras.push(pave({ createLocation: { $: { accountId, contactId, name: lead.address.slice(0, 120), address: lead.address, customFieldValues: requiredMap(locationRequired, lead) }, createdLocation: { id: {} } } })
      .catch((e) => `location: ${e.message}`));
  }
  extras.push(pave({ createComment: { $: { targetId: accountId, targetType: 'account', message: note }, createdComment: { id: {} } } })
    .catch((e) => `note: ${e.message}`));
  const problems = (await Promise.all(extras)).filter((x) => typeof x === 'string');
  if (!emailField || !phoneField) problems.push(`contact fields not found (email ${!!emailField}, phone ${!!phoneField})`);
  if (problems.length) console.error('jobtread partial', accountId, problems.join('; '));
  else console.log('jobtread created customer', accountId);
  return { ok: true };
}

async function sendCrm(lead, message) {
  if (!CRM_KEY) return { ok: false, skipped: true, error: 'CRM_INTAKE_KEY not set' };
  const r = await fetch(CRM_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-intake-key': CRM_KEY },
    body: JSON.stringify({ name: lead.name, email: lead.email, phone: lead.phone, message, source: 'website' }),
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok && j.ok !== false, error: r.ok ? j.error : `crm ${r.status} ${j.error || ''}` };
}

async function sendPortal(body) {
  if (!PORTAL_URL) return { ok: false, skipped: true };
  const r = await fetch(PORTAL_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok && j.ok !== false, error: r.ok ? j.error : `portal ${r.status}` };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false, error: 'Method not allowed' }); }
  const b = typeof req.body === 'string' ? (() => { try { return JSON.parse(req.body); } catch (e) { return {}; } })() : (req.body || {});
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';

  const lead = {
    name: clip(b.name, 120), email: clip(b.email, 200), phone: clip(b.phone, 40), address: clip(b.address, 240),
    service: clip(b.service, 120), timing: clip(b.timing, 240), heard: clip(b.heard, 240), msg: clip(b.msg, 4000),
    source: clip(b.source, 200),
  };

  // Bots get a normal-looking success so they don't retry, and nothing is sent.
  const elapsed = Number(b.elapsed_ms);
  if (clip(b.hp_fax2, 200) || (Number.isFinite(elapsed) && elapsed < MIN_FILL_MS) || looksLikeSpam(lead)) {
    return res.status(200).json({ ok: true });
  }
  if (rateLimited(ip)) return res.status(429).json({ ok: false, error: 'Too many requests. Please try again in a few minutes.' });
  if (!lead.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email) || lead.phone.replace(/\D/g, '').length < 10) {
    return res.status(400).json({ ok: false, error: 'Please check your name, email and phone.' });
  }

  const portalBody = {
    org: clip(b.org, 80) || 'painting-with-purpose', name: lead.name, email: lead.email, phone: lead.phone,
    service: lead.service, message: clip(b.message, 5000), town: clip(b.town, 120), page: clip(b.page, 200),
    source: b.source, consent_text: clip(b.consent_text, 1000), hp_fax2: '',
  };

  const pitch = pitchCheck(lead);
  if (pitch.flagged) {
    lead.pitch = pitch.reasons;
    console.log('lead flagged as possible pitch', pitch.score, pitch.reasons.join(' | '));
  }
  const crmMessage = [
    pitch.flagged && `[Possible spam or sales pitch: ${pitch.reasons.join(', ')}]`,
    lead.service && `Service: ${lead.service}`, lead.address && `Address: ${lead.address}`,
    lead.timing && `Timing: ${lead.timing}`, lead.heard && `Heard about us: ${lead.heard}`,
    lead.msg && `\n${lead.msg}`, portalBody.page && `\nForm: pwpvt.com${portalBody.page}`,
  ].filter(Boolean).join('\n');

  const fail = (e) => ({ ok: false, error: String(e) });
  const jtNote = [
    'Website estimate request (pwpvt.com)', `Email: ${lead.email}`, `Phone: ${lead.phone}`,
    crmMessage,
  ].filter(Boolean).join('\n');
  const [crm, portal, mail, sms, jt] = await Promise.all([
    sendCrm(lead, crmMessage).catch(fail),
    sendPortal(portalBody).catch(fail),
    sendEmail(lead).catch(fail),
    pitch.flagged ? { ok: false, skipped: true } : sendSms(lead).catch(fail),
    pitch.flagged ? { ok: false, skipped: true } : sendJobTread(lead, jtNote).catch(fail),
  ]);
  if (!crm.ok && !crm.skipped) console.error('crm intake failed', crm.error);
  if (!portal.ok && !portal.skipped) console.error('portal-lead failed', portal.error);
  if (!mail.ok) console.error('lead email failed', mail.error);
  if (!sms.ok && !sms.skipped) console.error('lead sms failed', sms.error);
  if (!jt.ok && !jt.skipped) console.error('jobtread failed', jt.error);

  if (crm.ok || portal.ok || mail.ok) return res.status(200).json({ ok: true });
  return res.status(502).json({ ok: false, error: 'That didn’t go through.' });
};
