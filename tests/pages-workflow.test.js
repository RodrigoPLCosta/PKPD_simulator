import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { expect, it } from 'vitest';

const { jobs } = parse(readFileSync('.github/workflows/deploy.yml', 'utf8'));
const action = (job, name) => job.steps.find(step => step.uses?.startsWith('actions/' + name + '@'));

it('gives a rebuilt Pages artifact a different name on each attempt', () => {
  const upload = action(jobs.build, 'upload-pages-artifact');
  expect(upload.with.name).toBe('${{ env.PAGES_ARTIFACT }}');
  expect(jobs.build.env.PAGES_ARTIFACT).toContain('${{ github.run_attempt }}');
});

it('reuses the original build name when only the deployment is retried', () => {
  expect(jobs.deploy.needs).toBe('build');
  expect(action(jobs.deploy, 'upload-pages-artifact')).toBeUndefined();
  expect(jobs.build.outputs.artifact_name).toBe('${{ env.PAGES_ARTIFACT }}');
  expect(action(jobs.deploy, 'deploy-pages').with.artifact_name)
    .toBe('${{ needs.build.outputs.artifact_name }}');
});
