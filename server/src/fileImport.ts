import path from 'node:path';
import { marked } from 'marked';
import mammoth from 'mammoth';
import { sanitizeRichText } from './sanitize.js';

export const SUPPORTED_EXTENSIONS = ['.txt', '.md', '.docx'] as const;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function deriveTitle(originalName: string): string {
  const base = path.basename(originalName, path.extname(originalName)).trim();
  const normalized = base.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return normalized.length > 0 ? normalized.slice(0, 120) : 'Imported Document';
}

export async function parseUploadedFile(
  buffer: Buffer,
  originalName: string
): Promise<{ title: string; html: string; extension: string }> {
  const ext = path.extname(originalName).toLowerCase();

  if (!SUPPORTED_EXTENSIONS.includes(ext as (typeof SUPPORTED_EXTENSIONS)[number])) {
    throw new UnsupportedFileError(
      `Unsupported file type "${ext || 'unknown'}". Please upload a .txt, .md, or .docx file.`
    );
  }

  let rawHtml = '';

  if (ext === '.txt') {
    const text = buffer.toString('utf8').replace(/\r\n/g, '\n').trim();
    if (!text) {
      rawHtml = '<p></p>';
    } else {
      rawHtml = text
        .split(/\n{2,}/)
        .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br />')}</p>`)
        .join('\n');
    }
  } else if (ext === '.md') {
    const markdown = buffer.toString('utf8');
    rawHtml = await marked.parse(markdown, { gfm: true, breaks: true });
  } else if (ext === '.docx') {
    try {
      const result = await mammoth.convertToHtml({ buffer });
      rawHtml = result.value;
    } catch {
      throw new UnsupportedFileError(
        'Could not read this .docx file. Please verify it is a valid Word document.'
      );
    }
  }

  return {
    title: deriveTitle(originalName),
    html: sanitizeRichText(rawHtml),
    extension: ext,
  };
}

export class UnsupportedFileError extends Error {
  statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedFileError';
  }
}
