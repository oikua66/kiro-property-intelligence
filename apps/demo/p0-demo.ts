import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { normalizeCandidate, persistNormalizationResult, type SearchCandidateEnvelope } from '../../modules/normalizer';
import { renderPropertyHtml } from '../../modules/renderer';
import { createPropertyMemoryClient } from '../../modules/storage/supabase';

async function main(): Promise<void> {
  const fixturePath = resolve(process.cwd(), 'fixtures/search-results/demo-candidate.json');
  const candidate = JSON.parse(await readFile(fixturePath, 'utf8')) as SearchCandidateEnvelope;

  const normalized = normalizeCandidate(candidate);
  const repository = createPropertyMemoryClient();
  const propertyId = await persistNormalizationResult(repository, candidate, normalized);
  const record = await repository.get(propertyId);

  if (!record) throw new Error(`Persisted property ${propertyId} could not be read back`);

  const page = renderPropertyHtml(record, { includeRawJson: true });
  const outDir = resolve(process.cwd(), 'artifacts/demo');
  await mkdir(outDir, { recursive: true });
  const outPath = resolve(outDir, `${propertyId}.html`.replaceAll(':', '-'));
  await writeFile(outPath, page.html, 'utf8');

  console.log(JSON.stringify({
    candidateId: candidate.candidate_id,
    propertyId,
    sourceCount: page.sourceCount,
    conflictCount: page.conflictCount,
    output: outPath,
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
