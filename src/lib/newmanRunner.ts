import newman from 'newman';
import type { PostmanSummary, PostmanTestResult } from './types';

export function runNewmanCollection(
    collectionPath: string,
    envVars: { key: string; value: string }[],
): Promise<PostmanSummary> {
    return new Promise((resolve, reject) => {
        newman.run({ collection: collectionPath, envVar: envVars, reporters: [] }, (err, summary) => {
            if (err) return reject(err);

            const details: PostmanTestResult[] = summary.run.executions.flatMap((exec) =>
                (exec.assertions ?? []).map((a) => ({
                    itemName: exec.item?.name || 'Request',
                    assertion: a.assertion,
                    passed: !a.error,
                    error: a.error?.message,
                })),
            );

            resolve({
                totalAssertions: summary.run.stats.assertions?.total ?? 0,
                failedAssertions: summary.run.stats.assertions?.failed ?? 0,
                details,
            });
        });
    });
}
