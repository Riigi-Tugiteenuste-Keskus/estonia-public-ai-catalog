/** Characters with a meaning in GitHub workflow commands. */
const ESCAPES = { '%': '%25', '\r': '%0D', '\n': '%0A', ':': '%3A', ',': '%2C' };

const escapeData = (text) => text.replace(/[%\r\n]/g, (character) => ESCAPES[character]);
const escapeProperty = (text) => text.replace(/[%\r\n:,]/g, (character) => ESCAPES[character]);

/**
 * Formats a problem for the console. In GitHub Actions it becomes an annotation on the file. The text
 * can come from a pull request, so it is escaped and cannot start a command of its own.
 */
export function formatProblem({ file, message }, inGitHubActions = Boolean(process.env.GITHUB_ACTIONS)) {
  if (!inGitHubActions) return `${file}: ${message}`;
  return `::error file=${escapeProperty(file)}::${escapeData(message)}`;
}
