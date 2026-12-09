import { appendFileSync } from 'node:fs';
import type { FullResult, Reporter, TestCase } from '@playwright/test/reporter';

/**
 * Lists the tests that failed and then passed on their retry in the GitHub job summary. The nightly WebKit run retries a
 * failed test once, so a one-off flake doesn't turn the night red; this keeps each flake in sight so it can be fixed.
 */
export default class FlakySummary implements Reporter {
  private flaky: string[] = [];

  onTestEnd(test: TestCase) {
    if (test.outcome() === 'flaky') this.flaky.push(test.titlePath().slice(1).join(' › '));
  }

  onEnd(_result: FullResult) {
    const file = process.env.GITHUB_STEP_SUMMARY;
    if (!file || !this.flaky.length) return;
    const names = [...new Set(this.flaky)];
    appendFileSync(file, `### Flaky: passed on a retry (${names.length})\n\n${names.map((n) => `- ${n}`).join('\n')}\n\n`);
  }
}
