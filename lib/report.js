import { appendFile } from 'node:fs/promises';

export async function publishReport(title, report) {
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY)
    await appendFile(process.env.GITHUB_STEP_SUMMARY, `# ${title}\n\n${report}\n`);
}
