// K-021 test helper: the first screens after a new research are card → «Analyse» → talk → «Let's go and see».
// Pages under test reach the overview and the inspection through these screens.
import { OpenAIAnalysisProvider } from '../../modules/property-intake';
import type { FreeOverview, IntakeSourceInput } from '../../modules/property-intake/types';
import { fakeAI } from './property-intake/fake-ai';

/** The overview after call 2 («Analyse»), made with the FAKE AI: plan items added, the card kept. */
export async function assessed(overview: FreeOverview, sources: IntakeSourceInput[], lang = 'en') {
  const p = new OpenAIAnalysisProvider({ apiKey: 'test-key-not-real', fetchImpl: fakeAI().fetch });
  const a = await p.assess({ facts: { property: { title: overview.identity.title }, facts: overview.characteristics, contradictions: overview.contradictions.map((c) => c.text), missing: [], card: overview.ai?.card ?? null }, sources }, { lang });
  return { overview: { ...overview, ai: { ...a.findings, card: overview.ai?.card } }, talk: a.talk };
}

/** From the object card through «Analyse» and «Let's go and see» to the inspection, optionally on to the overview. */
export async function throughFirstScreens(d: Document, until: (fn: () => boolean, label: string) => Promise<void>, toOverview = true) {
  await until(() => !!d.querySelector('[data-card=identity]'), 'object card');
  (d.querySelector('[data-flow=analyze]') as HTMLElement).click();
  await until(() => !!d.querySelector('[data-flow=go]'), 'engineer talk');
  (d.querySelector('[data-flow=go]') as HTMLElement).click();
  await until(() => !!d.querySelector('[data-prep=with-me]'), 'before the visit'); // K-028
  (d.querySelector('[data-prep=with-me]') as HTMLElement).click();
  await until(() => !!d.querySelector('[data-nav=questions]'), 'inspection');
  if (!toOverview) return;
  (d.querySelector('[data-nav=overview]') as HTMLElement).click();
  await until(() => !!d.querySelector('[data-ov=identity]'), 'overview');
}
