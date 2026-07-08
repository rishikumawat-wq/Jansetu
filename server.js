/**
 * JanSetu AI — server
 * Citizen voice/photo/text -> Gemini multimodal analysis -> ranked MP intelligence.
 *
 * Endpoints
 *   POST  /api/report        analyse + file a new grievance
 *   GET   /api/reports       all reports, enriched with cluster counts + priority score
 *   PATCH /api/reports/:id   update status (new | acknowledged | resolved)
 *   POST  /api/brief         Gemini writes the MP's weekly constituency brief
 *   GET   /api/health        config check
 */

require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const GEMINI_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const DATA_FILE = path.join(__dirname, 'data', 'reports.json');

app.use(express.json({ limit: '30mb' }));
app.use(express.static(path.join(__dirname, 'public')));

/* ---------------------------------- storage ---------------------------------- */

function ensureData() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, '[]');
}
function loadReports() {
  ensureData();
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); }
  catch { return []; }
}
function saveReports(reports) {
  ensureData();
  fs.writeFileSync(DATA_FILE, JSON.stringify(reports, null, 2));
}
function nextId(reports) {
  const year = new Date().getFullYear();
  return `JS-${year}-${String(reports.length + 1).padStart(4, '0')}`;
}

/* ------------------------------- gemini helpers ------------------------------ */

async function callGemini(parts, { json = true, temperature = 0.2 } = {}) {
  if (!GEMINI_KEY) {
    const err = new Error('GEMINI_API_KEY missing. Copy .env.example to .env and paste your key from https://aistudio.google.com/apikey');
    err.status = 400;
    throw err;
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature,
      ...(json ? { responseMimeType: 'application/json' } : {})
    }
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_KEY },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    const err = new Error(`Gemini API error ${res.status}: ${detail.slice(0, 400)}`);
    err.status = 502;
    throw err;
  }
  const data = await res.json();
  const text = (data.candidates?.[0]?.content?.parts || [])
    .map(p => p.text || '')
    .join('');
  if (!text) throw new Error('Gemini returned an empty response.');
  return text;
}

function parseJsonLoose(text) {
  // Strip markdown fences if the model added them despite responseMimeType.
  const cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim();
  try { return JSON.parse(cleaned); }
  catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end !== -1) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error('Could not parse Gemini JSON output.');
  }
}

/* ------------------------------ analysis prompt ------------------------------ */

const CATEGORIES = ['roads', 'water', 'electricity', 'sanitation', 'health', 'education', 'safety', 'environment', 'other'];

const ANALYSIS_INSTRUCTIONS = `You are the intake officer of "JanSetu AI", a constituency grievance system for a Member of Parliament in India.

A citizen has submitted a grievance. The submission may include free text (any Indian language), a voice recording (any Indian language), and/or a photo. Analyse EVERYTHING provided together as one grievance.

Return ONLY a single JSON object with exactly these keys:
{
  "title": "short 5-9 word English title of the issue",
  "category": "one of: ${CATEGORIES.join(' | ')}",
  "department": "the Indian government department/agency responsible (e.g. PWD, Jal Board, DISCOM, Municipal Corporation, PHC/CMHO, Education Dept, Police)",
  "severity": 1-5 integer (5 = danger to life / total service failure, 3 = significant disruption, 1 = minor),
  "affected_scope": "one of: individual | street | ward | constituency",
  "summary_en": "2-3 sentence factual English summary an MP's office can act on",
  "summary_hi": "the same summary in Hindi (Devanagari script)",
  "suggested_action": "one concrete first action for the MP's office",
  "location_guess": "any locality/landmark mentioned or visible, else empty string",
  "language_detected": "language of the citizen's input",
  "transcript": "verbatim transcript of the voice note if audio was provided, else empty string",
  "photo_evidence": "one sentence describing what the photo shows if provided, else empty string"
}

Rules: be factual, never invent details not present in the input; severity must reflect risk to life and scale of disruption; keep summaries specific (names of roads, wards, landmarks if given).`;

/* --------------------------------- scoring ----------------------------------- */

const SCOPE_WEIGHT = { individual: 5, street: 10, ward: 16, constituency: 24 };

function haversineKm(a, b) {
  const R = 6371, toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Cluster = same category within ~1.2 km (or same location text when no coords). */
function enrich(reports) {
  return reports.map(r => {
    const siblings = reports.filter(o => {
      if (o.id === r.id || o.category !== r.category) return false;
      if (r.lat && r.lng && o.lat && o.lng) {
        return haversineKm({ lat: r.lat, lng: r.lng }, { lat: o.lat, lng: o.lng }) <= 1.2;
      }
      const a = (r.location_guess || r.address || '').toLowerCase().trim();
      const bTxt = (o.location_guess || o.address || '').toLowerCase().trim();
      return a && bTxt && (a.includes(bTxt) || bTxt.includes(a));
    });
    const clusterCount = siblings.length + 1;
    const score =
      (r.severity || 3) * 20 +
      (SCOPE_WEIGHT[r.affected_scope] || 10) +
      Math.min(siblings.length * 6, 24); // repeated complaints raise priority
    return { ...r, cluster_count: clusterCount, priority_score: score };
  });
}

/* --------------------------------- routes ------------------------------------ */

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, model: GEMINI_MODEL, keyConfigured: Boolean(GEMINI_KEY) });
});

app.get('/api/reports', (_req, res) => {
  const reports = enrich(loadReports());
  reports.sort((a, b) => b.priority_score - a.priority_score || new Date(b.createdAt) - new Date(a.createdAt));
  res.json(reports);
});

app.post('/api/report', async (req, res) => {
  try {
    const { text, audioBase64, audioMime, imageBase64, imageMime, lat, lng, address, citizenName } = req.body || {};
    if (!text && !audioBase64 && !imageBase64) {
      return res.status(400).json({ error: 'Provide text, a voice note, or a photo.' });
    }

    const parts = [{ text: ANALYSIS_INSTRUCTIONS }];
    if (text) parts.push({ text: `Citizen's written message: """${String(text).slice(0, 4000)}"""` });
    if (address) parts.push({ text: `Citizen-entered location: ${String(address).slice(0, 200)}` });
    if (audioBase64) parts.push({ inlineData: { mimeType: audioMime || 'audio/webm', data: audioBase64 } });
    if (imageBase64) parts.push({ inlineData: { mimeType: imageMime || 'image/jpeg', data: imageBase64 } });

    const raw = await callGemini(parts);
    const ai = parseJsonLoose(raw);

    // Guard-rail the model output.
    ai.category = CATEGORIES.includes(ai.category) ? ai.category : 'other';
    ai.severity = Math.min(5, Math.max(1, parseInt(ai.severity, 10) || 3));
    if (!SCOPE_WEIGHT[ai.affected_scope]) ai.affected_scope = 'street';

    const reports = loadReports();
    const report = {
      id: nextId(reports),
      createdAt: new Date().toISOString(),
      status: 'new',
      citizenName: (citizenName || 'Citizen').slice(0, 60),
      channel: audioBase64 ? 'voice' : imageBase64 ? 'photo' : 'text',
      raw_text: text || '',
      address: address || '',
      lat: typeof lat === 'number' ? lat : null,
      lng: typeof lng === 'number' ? lng : null,
      ...ai
    };
    reports.push(report);
    saveReports(reports);

    res.json(enrich(reports).find(r => r.id === report.id));
  } catch (err) {
    console.error(err);
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.patch('/api/reports/:id', (req, res) => {
  const { status } = req.body || {};
  if (!['new', 'acknowledged', 'resolved'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  const reports = loadReports();
  const report = reports.find(r => r.id === req.params.id);
  if (!report) return res.status(404).json({ error: 'Report not found.' });
  report.status = status;
  report.updatedAt = new Date().toISOString();
  saveReports(reports);
  res.json(report);
});

app.post('/api/brief', async (_req, res) => {
  try {
    const reports = enrich(loadReports());
    if (!reports.length) return res.status(400).json({ error: 'No reports yet. Run `npm run seed` or file one.' });

    const compact = reports.map(r => ({
      id: r.id, title: r.title, category: r.category, severity: r.severity,
      scope: r.affected_scope, status: r.status, location: r.location_guess || r.address,
      cluster: r.cluster_count, filed: r.createdAt.slice(0, 10), summary: r.summary_en
    }));

    const prompt = `You are the constituency intelligence officer for a Member of Parliament in India.
Below is the full JSON export of citizen grievances filed through JanSetu AI.

Write the MP's weekly constituency brief. Return ONLY a JSON object with exactly these keys:
{
  "headline": "one-line state of the constituency",
  "period": "date range covered",
  "top_priorities": [ { "title": "...", "why": "1-2 sentences citing report IDs", "recommended_action": "specific next step", "est_beneficiaries": "e.g. ~4,000 residents of Ward 12" } ],  // exactly 3 items, highest impact first
  "emerging_trends": [ "2-3 short bullets on patterns across reports" ],
  "mplads_recommendation": "one paragraph: how to deploy MPLADS funds this month against these issues, with a rough ₹ split",
  "draft_statement_en": "3-4 sentence public statement the MP can post, in English",
  "draft_statement_hi": "the same statement in Hindi (Devanagari)"
}

Grievance data: ${JSON.stringify(compact)}`;

    const raw = await callGemini([{ text: prompt }], { temperature: 0.4 });
    res.json(parseJsonLoose(raw));
  } catch (err) {
    console.error(err);
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`\n  JanSetu AI running  →  http://localhost:${PORT}`);
  console.log(`  Model: ${GEMINI_MODEL}   Key configured: ${GEMINI_KEY ? 'yes' : 'NO — copy .env.example to .env'}\n`);
});
