// Fake OpenAI endpoint for offline tests. It "reads" the sources it receives by searching their text, like an AI
// would, and returns quotes that really occur — plus deliberate mistakes the server must reject. No network.
export interface FakeAI {
  fetch: typeof fetch;
  calls: Array<{ url: string; auth: string; body: any }>;
  mode: 'ok' | 'http500' | 'badjson' | 'timeout' | 'garbage';
}

type Src = { source_id: string; type: string; text: string };

function find(srcs: Src[], re: RegExp): { s: Src; m: RegExpMatchArray } | null {
  for (const s of srcs) { const m = s.text.match(re); if (m) return { s, m }; }
  return null;
}

function answer(srcs: Src[]) {
  const claims: any[] = [];
  const add = (field: string, value: unknown, hit: { s: Src; m: RegExpMatchArray } | null, quote?: string) => {
    if (hit) claims.push({ field, value, source_id: hit.s.source_id, quote: quote ?? hit.m[0] });
  };
  for (const s of srcs) {
    const area = s.text.match(/(\d{2,3})\s?m2/);
    if (area) claims.push({ field: 'area_m2', value: Number(area[1]), source_id: s.source_id, quote: area[0] });
  }
  add('property_type', 'apartment', find(srcs, /\b(stan|apartment)\b/i));
  add('property_type', 'house', find(srcs, /\b(family house|detached two-storey family house)\b/i));
  add('unit_floor', 5, find(srcs, /5\. sprat/));
  add('building_floors', 5, find(srcs, /sprat od 5/));
  add('elevator', false, find(srcs, /bez lifta/));
  add('year_built', 1978, find(srcs, /1978/));
  add('year_built', 1998, find(srcs, /Built in 1998/));
  add('heating', 'district heating', find(srcs, /Centralno grejanje/i));
  add('heating', 'gas boiler', find(srcs, /Gas boiler heating/));
  add('sewage', 'septic tank', find(srcs, /septic tank/));
  add('plot_m2', 450, find(srcs, /450 m2 plot/));
  add('city', 'Novi Sad', find(srcs, /Novi Sad/));
  add('city', 'Kragujevac', find(srcs, /Kragujevac/));
  add('leaks_claim', 'no dampness', find(srcs, /No dampness/));
  add('leaks_claim', 'nema vlage', find(srcs, /nema vlage/));
  // deliberate mistakes: an invented quote, an unknown source and an unknown field
  claims.push({ field: 'foundation', value: 'cracked foundation', source_id: srcs[0]?.source_id, quote: 'the foundation is cracked' });
  claims.push({ field: 'rooms', value: 9, source_id: 'no-such-source', quote: '9 rooms' });
  claims.push({ field: 'owner_name', value: 'x', source_id: srcs[0]?.source_id, quote: srcs[0]?.text.slice(0, 5) });
  const roof = find(srcs, /new roof in 2015|5\. sprat od 5/);
  // K-021 object card: stated items with real quotes, plus one invented item the server must drop
  const loc = find(srcs, /Novi Sad|Kragujevac/), price = find(srcs, /(\d[\d.]*)\s?(EUR|€)/), heat = find(srcs, /Centralno grejanje|Gas boiler heating/i);
  const card = {
    location: [...(loc ? [{ text: `City: ${loc.m[0]}`, source_id: loc.s.source_id, quote: loc.m[0] }] : []), { text: 'Next to a park', source_id: srcs[0]?.source_id, quote: 'quiet park nearby' }],
    price: price ? { amount: Number(price.m[1].replace(/\./g, '')), currency: 'EUR', source_id: price.s.source_id, quote: price.m[0] } : null,
    included: [],
    systems: heat ? [{ system: 'heating', text: heat.m[0], source_id: heat.s.source_id, quote: heat.m[0] }] : [],
  };
  return {
    claims, card,
    risks: [
      ...(roof ? [{ title: 'Possible roof leaks above the living space', why: 'The roof is directly involved.', element: 'roof', citations: [{ source_id: roof.s.source_id, quote: roof.m[0] }] }] : []),
      { title: 'Possible hidden moisture', why: 'No source mentions waterproofing.', element: 'interior', citations: [] },
    ],
    seller_questions: [{ text: 'Can you show the register extract with the area?', why: 'Sources disagree on the area.', citations: [] }],
    directions: [{ title: 'Compare the measured area with the register', why: 'Area differs between sources.', element: 'documents', citations: [] }],
  };
}

export function fakeAI(): FakeAI {
  const f: FakeAI = {
    calls: [], mode: 'ok',
    fetch: (async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      // K-022 language guard: answered with the same strings and not counted, so call counts stay those of the main calls
      if (/^(Translate|Check) every string/.test(body.messages[0].content)) return new Response(JSON.stringify({ choices: [{ message: { content: body.messages[1].content } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
      f.calls.push({ url, auth: String((init.headers as any).authorization), body });
      if (f.mode === 'timeout') { const e = new Error('aborted'); e.name = 'AbortError'; throw e; }
      if (f.mode === 'http500') return new Response('{"error":{"message":"echo of input text"}}', { status: 500 });
      if (/PRELIMINARY report/.test(body.messages[0].content)) { // function C: AI report draft over the stored case data
        const data = JSON.parse(body.messages[1].content);
        const draft = {
          summary: `Preliminary summary of ${data.property.title ?? 'the property'} (fake AI).`,
          established: data.facts.slice(0, 3).map((x: any) => x.text), contradictions: data.contradictions,
          risks: data.plan.risks.map((r: any) => r.title), unknowns: data.missing.slice(0, 3),
          next_steps: data.inspection.map((i: any) => `Recheck: ${i.item}`),
        };
        return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(draft) } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (/^ASSESSMENT/.test(body.messages[0].content)) { // K-021 call 2 («Analyse») over the stored data
        const data = JSON.parse(body.messages[1].content);
        const srcs = (data.sources ?? []) as Src[];
        const roof = find(srcs, /new roof in 2015|5\. sprat od 5/);
        const out = {
          talk: { summary: `I looked at ${data.property?.title ?? 'the property'} (fake AI).`, liked: (data.facts ?? []).slice(0, 2).map((x: any) => `Good: ${x.text}`),
            doubts: data.contradictions ?? [], unknown: (data.missing ?? []).slice(0, 2), kit: (data.card?.systems ?? []).map((x: any) => x.text),
            cleared: data.previous_talk ? ['The seller confirmed the heating.'] : ['must be ignored'] },
          risks: [
            ...(roof ? [{ title: 'Possible roof leaks above the living space', why: 'The roof is directly involved.', element: 'roof', citations: [{ source_id: roof.s.source_id, quote: roof.m[0] }] }] : []),
            { title: 'Possible hidden moisture', why: 'No source mentions waterproofing.', element: 'interior', citations: [] },
          ],
          seller_questions: [{ text: 'Can you show the register extract with the area?', why: 'Sources disagree on the area.', citations: [] }],
          directions: [{ title: 'Compare the measured area with the register', why: 'Area differs between sources.', element: 'documents', citations: [] }],
        };
        return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(out) } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      const c0 = body.messages[1].content; const srcs = JSON.parse(Array.isArray(c0) ? c0[0].text : c0).sources as Src[]; // multimodal: first part is the text sources
      const content = f.mode === 'badjson' ? 'not json' : f.mode === 'garbage' ? JSON.stringify({ claims: 'x', risks: [{}], directions: 5 }) : JSON.stringify(answer(srcs));
      return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as unknown as typeof fetch,
  };
  return f;
}
