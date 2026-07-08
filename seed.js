/**
 * Seeds data/reports.json with realistic grievances (Jaipur constituency flavour)
 * so the MP Dashboard is full for demos. Works without a Gemini key.
 * Usage: npm run seed
 */
const fs = require('fs');
const path = require('path');

const daysAgo = d => new Date(Date.now() - d * 86400000).toISOString();

const seeds = [
  {
    title: 'Open transformer sparking near government school',
    category: 'electricity', department: 'DISCOM (JVVNL)', severity: 5, affected_scope: 'ward',
    summary_en: 'An uncovered distribution transformer outside Govt. Sr. Sec. School, Jagatpura is sparking during evening load hours. Children pass within two metres of it daily. Residents report two minor shock incidents this month.',
    summary_hi: 'जगतपुरा के राजकीय विद्यालय के बाहर खुला ट्रांसफार्मर शाम के समय चिंगारियां छोड़ रहा है। बच्चे रोज़ इसके पास से गुजरते हैं। इस महीने दो छोटी दुर्घटनाएं हो चुकी हैं।',
    suggested_action: 'Direct JVVNL AEN to fence and service the transformer within 48 hours; request compliance photo.',
    location_guess: 'Jagatpura, near Govt. Sr. Sec. School', language_detected: 'Hindi',
    lat: 26.8412, lng: 75.8480, status: 'new', channel: 'voice', citizenName: 'Ramesh Meena', createdAt: daysAgo(1)
  },
  {
    title: 'PHC out of BP and diabetes medicines',
    category: 'health', department: 'CMHO / Medical & Health Dept', severity: 4, affected_scope: 'ward',
    summary_en: 'Sanganer PHC has had no stock of amlodipine and metformin for 11 days. Elderly patients are being turned away or asked to buy privately at 6x cost.',
    summary_hi: 'सांगानेर पीएचसी में 11 दिनों से बीपी और शुगर की दवाइयां उपलब्ध नहीं हैं। बुजुर्ग मरीजों को लौटाया जा रहा है या महंगे निजी विकल्प बताए जा रहे हैं।',
    suggested_action: 'Escalate to CMHO for emergency indent; verify stock via DVDMS portal.',
    location_guess: 'PHC Sanganer', language_detected: 'Hindi',
    lat: 26.8180, lng: 75.7710, status: 'acknowledged', channel: 'text', citizenName: 'Sunita Sharma', createdAt: daysAgo(2)
  },
  {
    title: 'Waterlogging blocks route to Amanishah Nala bridge',
    category: 'roads', department: 'PWD / Nagar Nigam', severity: 4, affected_scope: 'ward',
    summary_en: 'Pre-monsoon rain has left 2 ft standing water on the approach road to Amanishah Nala bridge for 4 days. School vans and ambulances are detouring 6 km.',
    summary_hi: 'अमानीशाह नाले के पुल की सड़क पर चार दिनों से दो फीट पानी भरा है। स्कूल वैन और एंबुलेंस को 6 किमी घूमकर जाना पड़ रहा है।',
    suggested_action: 'Deploy Nagar Nigam pumps today; add drainage line to monsoon action plan.',
    location_guess: 'Amanishah Nala approach road', language_detected: 'Hindi',
    lat: 26.8890, lng: 75.7620, status: 'new', channel: 'photo', citizenName: 'Imran Khan', createdAt: daysAgo(4)
  },
  {
    title: 'Streetlights dark on Malviya Nagar main road',
    category: 'safety', department: 'Nagar Nigam (Lighting)', severity: 3, affected_scope: 'street',
    summary_en: '14 consecutive streetlights are out on the Malviya Nagar main road stretch near the metro pillar. Women commuters report feeling unsafe after 8 pm.',
    summary_hi: 'मालवीय नगर मुख्य सड़क पर मेट्रो पिलर के पास 14 स्ट्रीट लाइटें बंद हैं। महिलाएं रात 8 बजे के बाद असुरक्षित महसूस करती हैं।',
    suggested_action: 'Raise lighting work order; request repair within 72 hours.',
    location_guess: 'Malviya Nagar main road', language_detected: 'Hindi',
    lat: 26.8570, lng: 75.8140, status: 'new', channel: 'voice', citizenName: 'Priya Rathore', createdAt: daysAgo(3)
  },
  {
    title: 'Garbage depot overflowing beside vegetable market',
    category: 'sanitation', department: 'Nagar Nigam (Sanitation)', severity: 3, affected_scope: 'street',
    summary_en: 'The secondary garbage collection point beside the Mansarovar vegetable market has not been cleared for a week. Stray cattle and smell are driving customers away.',
    summary_hi: 'मानसरोवर सब्जी मंडी के पास कचरा डिपो एक हफ्ते से साफ नहीं हुआ है। बदबू और आवारा पशुओं से ग्राहक परेशान हैं।',
    suggested_action: 'Schedule daily 6 am clearance; issue notice to sanitation contractor.',
    location_guess: 'Mansarovar vegetable market', language_detected: 'Hindi',
    lat: 26.8500, lng: 75.7650, status: 'new', channel: 'photo', citizenName: 'Mahesh Gupta', createdAt: daysAgo(5)
  },
  {
    title: 'Low water pressure across Mansarovar Sector 7',
    category: 'water', department: 'PHED / Jal Board', severity: 3, affected_scope: 'ward',
    summary_en: 'Households across Mansarovar Sector 7 receive water for only 20 minutes at low pressure. Overhead tanks are not filling; residents are buying tankers.',
    summary_hi: 'मानसरोवर सेक्टर 7 में केवल 20 मिनट कम दबाव से पानी आ रहा है। टंकियां नहीं भर रहीं, लोग टैंकर खरीदने को मजबूर हैं।',
    suggested_action: 'Ask PHED JEN for valve-timing audit; publish revised supply schedule.',
    location_guess: 'Mansarovar Sector 7', language_detected: 'Hindi',
    lat: 26.8455, lng: 75.7580, status: 'acknowledged', channel: 'text', citizenName: 'Kavita Jain', createdAt: daysAgo(6)
  },
  {
    title: 'Crack in government school classroom wall',
    category: 'education', department: 'Education Dept / RIDCOR', severity: 4, affected_scope: 'ward',
    summary_en: 'A load-bearing wall in Class 6 of the Govt. Girls School, Sanganer shows a widening diagonal crack. 43 students are being seated in the corridor as a precaution.',
    summary_hi: 'सांगानेर राजकीय बालिका विद्यालय की कक्षा 6 की दीवार में बड़ी दरार आ गई है। एहतियातन 43 छात्राओं को बरामदे में बैठाया जा रहा है।',
    suggested_action: 'Request PWD structural inspection this week; explore MPLADS for classroom repair.',
    location_guess: 'Govt. Girls School, Sanganer', language_detected: 'Hindi',
    lat: 26.8225, lng: 75.7745, status: 'new', channel: 'photo', citizenName: 'Anita Verma', createdAt: daysAgo(2)
  },
  {
    title: 'Stray cattle causing accidents near bus stand',
    category: 'safety', department: 'Nagar Nigam (Cattle Cell)', severity: 2, affected_scope: 'street',
    summary_en: 'Herds of stray cattle sit on the carriageway near the Sanganer bus stand after dusk. Two-wheeler riders report near-miss accidents nightly.',
    summary_hi: 'सांगानेर बस स्टैंड के पास शाम के बाद आवारा पशु सड़क पर बैठ जाते हैं, जिससे दोपहिया चालकों को खतरा है।',
    suggested_action: 'Coordinate cattle-catching drive with Nagar Nigam; add reflective collars program.',
    location_guess: 'Sanganer bus stand', language_detected: 'Hindi',
    lat: 26.8190, lng: 75.7790, status: 'resolved', channel: 'text', citizenName: 'Deepak Soni', createdAt: daysAgo(8)
  },
  {
    title: 'Broken hand pump, only water source for basti',
    category: 'water', department: 'PHED', severity: 4, affected_scope: 'street',
    summary_en: 'The single hand pump serving 30 families in the Jagatpura kachhi basti has been broken for 5 days. Women are walking 1.5 km for drinking water.',
    summary_hi: 'जगतपुरा कच्ची बस्ती का एकमात्र हैंडपंप 5 दिनों से खराब है। महिलाएं पीने के पानी के लिए 1.5 किमी पैदल जा रही हैं।',
    suggested_action: 'Sanction immediate repair via PHED mobile unit; assess piped connection under Jal Jeevan Mission.',
    location_guess: 'Jagatpura kachhi basti', language_detected: 'Hindi',
    lat: 26.8380, lng: 75.8525, status: 'new', channel: 'voice', citizenName: 'Santosh Devi', createdAt: daysAgo(1)
  },
  {
    title: 'Construction dust cloud around stone cutting units',
    category: 'environment', department: 'RSPCB / Nagar Nigam', severity: 3, affected_scope: 'ward',
    summary_en: 'Unlicensed stone-cutting units near the Sitapura industrial edge run without water sprinklers. Residents within 500 m report persistent cough and dust-coated homes.',
    summary_hi: 'सीतापुरा औद्योगिक क्षेत्र के पास पत्थर कटाई इकाइयां बिना पानी छिड़काव के चल रही हैं। आसपास के निवासियों को खांसी और धूल की समस्या है।',
    suggested_action: 'Refer to RSPCB for inspection; mandate sprinkler compliance.',
    location_guess: 'Sitapura industrial edge', language_detected: 'Hindi',
    lat: 26.7830, lng: 75.8330, status: 'new', channel: 'photo', citizenName: 'Vikram Choudhary', createdAt: daysAgo(7)
  }
];

const reports = seeds.map((s, i) => ({
  id: `JS-${new Date().getFullYear()}-${String(i + 1).padStart(4, '0')}`,
  raw_text: '', address: s.location_guess, transcript: '', photo_evidence: '',
  ...s
}));

const out = path.join(__dirname, 'data', 'reports.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(reports, null, 2));
console.log(`Seeded ${reports.length} reports → data/reports.json`);
console.log('Start the app with:  npm start');
