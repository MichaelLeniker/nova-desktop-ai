import { readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, basename } from 'node:path';

export interface SearchResult {
  name: string;
  path: string;
  type: 'file' | 'folder';
  modifiedDaysAgo: number;
}

export interface SearchOutcome {
  matchedResults: SearchResult[];
  recentFallback: SearchResult[];
}

const SKIP_NAMES = new Set([
  'node_modules', '.git', '.Trash', '.DS_Store',
  'Library', 'Applications', 'System',
]);

const SEARCHABLE_EXTENSIONS = new Set([
  '.pdf', '.doc', '.docx', '.txt', '.md', '.pages',
  '.xls', '.xlsx', '.ppt', '.pptx', '.key', '.numbers',
  '.csv', '.rtf', '.png', '.jpg', '.jpeg', '.heic',
  '.zip', '.mp4', '.mov',
]);

const MAX_DEPTH = 3;

const scanFolder = async (
  folderPath: string,
  results: SearchResult[],
  depth: number,
): Promise<void> => {
  if (depth > MAX_DEPTH) return;
  if (!existsSync(folderPath)) return;

  let entries;
  try {
    entries = await readdir(folderPath, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (entry.name.startsWith('.') || SKIP_NAMES.has(entry.name)) continue;

    const fullPath = join(folderPath, entry.name);
    const ext = extname(entry.name).toLowerCase();

    if (!entry.isDirectory() && !SEARCHABLE_EXTENSIONS.has(ext)) continue;

    try {
      const fileStat = await stat(fullPath);
      const modifiedDaysAgo = Math.floor((Date.now() - fileStat.mtimeMs) / 86_400_000);
      results.push({
        name: entry.name,
        path: fullPath,
        type: entry.isDirectory() ? 'folder' : 'file',
        modifiedDaysAgo,
      });
    } catch {
      // skip unreadable files
    }

    if (entry.isDirectory()) {
      await scanFolder(fullPath, results, depth + 1);
    }
  }
};

const SYNONYM_GROUPS: string[][] = [
  ['certificate', 'certificates', 'diploma', 'diplomas', 'certification',
   'certifications', 'intyg', 'betyg', 'cbre', 'goldman'],
  ['resume', 'resumes', 'cv', 'curriculum'],
  ['invoice', 'invoices', 'receipt', 'receipts'],
  ['photo', 'photos', 'picture', 'pictures', 'image', 'images'],
  ['contract', 'contracts', 'agreement', 'agreements'],
  ['budget', 'finance', 'financial', 'expense', 'expenses'],
  ['report', 'reports', 'analysis'],
];

const expandQueryTerms = (query: string): string[] => {
  const STOP_WORDS = new Set([
    'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all',
    'can', 'her', 'was', 'one', 'our', 'out', 'day', 'get',
    'has', 'him', 'his', 'how', 'its', 'may', 'new', 'now',
    'old', 'see', 'two', 'who', 'did', 'any', 'my', 'do',
    'have', 'what', 'there', 'from', 'that', 'this', 'with',
    'they', 'will', 'been', 'more', 'also', 'into', 'some',
  ]);

  const words = query
    .toLowerCase()
    .replace(/[?!.,;:'"]/g, '') // strip punctuation Whisper adds
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

  const expanded = new Set(words);

  for (const word of words) {
    for (const group of SYNONYM_GROUPS) {
      if (group.some((synonym) => synonym.includes(word) || word.includes(synonym))) {
        group.forEach((s) => expanded.add(s));
      }
    }
  }

  return Array.from(expanded);
};

export const searchApprovedFolders = async (
  query: string,
  approvedFolders: string[],
): Promise<SearchOutcome> => {
  // Scan all approved folders
  const allFiles: SearchResult[] = [];
  for (const folder of approvedFolders) {
    await scanFolder(folder, allFiles, 0);
  }

  console.log(`[Search] Total files scanned: ${allFiles.length} across ${approvedFolders.length} folders`);

  const terms = expandQueryTerms(query);
  console.log(`[Search] Expanded query terms:`, terms);

  // Match files where any term appears anywhere in the filename
  const matchedResults = allFiles.filter((file) => {
    const nameLower = file.name.toLowerCase();
    return terms.some((term) => nameLower.includes(term));
  });

  // Recent fallback — last 15 modified files for AI context
  const recentFallback = [...allFiles]
    .sort((a, b) => a.modifiedDaysAgo - b.modifiedDaysAgo)
    .slice(0, 15);

  return { matchedResults, recentFallback };
};

export const formatSearchResultsForPrompt = (outcome: SearchOutcome): string => {
  const { matchedResults, recentFallback } = outcome;
  let text = '';

  if (matchedResults.length > 0) {
    text += `Files that directly match the search:\n`;
    text += matchedResults
      .map((r) => {
        const folder = r.path.replace(r.name, '').replace(/\/$/, '').split('/').pop() ?? 'unknown';
        const age = r.modifiedDaysAgo === 0 ? 'today'
          : r.modifiedDaysAgo === 1 ? 'yesterday'
          : `${r.modifiedDaysAgo} days ago`;
        return `- ${r.name} (in ${folder}, modified ${age})`;
      })
      .join('\n');
    text += '\n\n';
  } else {
    text += `No files matched the search terms directly.\n\n`;
  }

  if (recentFallback.length > 0) {
    text += `Recent files for context:\n`;
    text += recentFallback
      .slice(0, 8)
      .map((r) => `- ${r.name}`)
      .join('\n');
  }

  return text;
};