import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth';
import { FileKind, UploadedProjectFile } from '../types/viva';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const CODE_EXTENSIONS = new Set([
  'java',
  'py',
  'c',
  'cpp',
  'h',
  'hpp',
  'js',
  'ts',
  'tsx',
  'jsx',
  'html',
  'css',
  'sql',
  'json',
  'xml',
  'php',
  'rb',
  'cs',
  'kt',
  'swift',
]);

const TEXT_EXTENSIONS = new Set(['txt', 'md', 'csv', 'tsv', 'log', 'rtf']);
const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp']);

function getExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function detectFileKind(file: File): FileKind | null {
  const ext = getExtension(file.name);
  if (ext === 'pdf' || file.type === 'application/pdf') return 'pdf';
  if (
    ext === 'docx' ||
    file.type ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'docx';
  }
  if (IMAGE_EXTENSIONS.has(ext) || file.type.startsWith('image/')) {
    return 'image';
  }
  if (CODE_EXTENSIONS.has(ext)) return 'code';
  if (TEXT_EXTENSIONS.has(ext) || file.type.startsWith('text/')) return 'text';
  return null;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

async function parsePdfFile(file: File): Promise<{
  extractedText: string;
  imageDataUrls: string[];
  pageCount: number;
  parseStatus: 'ok' | 'partial' | 'unreadable';
  parseNote?: string;
}> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;

  const pageTexts: string[] = [];
  const imageDataUrls: string[] = [];
  let sparsePages = 0;

  // Render up to 6 sparse/diagram pages as images so Vision can read charts, scans, or handwritten notes
  const maxVisualPages = 6;

  for (let i = 1; i <= pageCount; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const strings = textContent.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    const pageText = strings.join(' ').replace(/\s+/g, ' ').trim();

    if (pageText.length > 0) {
      pageTexts.push(`--- Page ${i} ---\n${pageText}`);
    }

    // If page has very little selectable text (likely scanned image, diagram, or handwritten), snapshot it
    if (pageText.length < 120 && imageDataUrls.length < maxVisualPages) {
      sparsePages++;
      try {
        const viewport = page.getViewport({ scale: 1.4 });
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (ctx) {
          canvas.width = Math.min(viewport.width, 1400);
          const scaleFactor = canvas.width / viewport.width;
          canvas.height = Math.round(viewport.height * scaleFactor);
          const scaledViewport = page.getViewport({
            scale: 1.4 * scaleFactor,
          });
          await page.render({
            canvasContext: ctx,
            viewport: scaledViewport,
            canvas,
          }).promise;
          imageDataUrls.push(canvas.toDataURL('image/jpeg', 0.82));
        }
      } catch {
        // Ignore single-page render failure and rely on text if available
      }
    }
  }

  const combinedText = pageTexts.join('\n\n').trim();
  if (!combinedText && imageDataUrls.length === 0) {
    return {
      extractedText: '',
      imageDataUrls: [],
      pageCount,
      parseStatus: 'unreadable',
      parseNote:
        'PDF had no extractable text and pages could not be rendered.',
    };
  }

  if (!combinedText && imageDataUrls.length > 0) {
    return {
      extractedText: '',
      imageDataUrls,
      pageCount,
      parseStatus: 'partial',
      parseNote: `Scanned/image PDF (${pageCount} pages). Sent ${imageDataUrls.length} page image(s) for visual reading.`,
    };
  }

  const note =
    sparsePages > 0
      ? `Extracted text from ${pageCount} page(s); also captured ${imageDataUrls.length} diagram/scan page image(s).`
      : `Extracted text from ${pageCount} page(s).`;

  return {
    extractedText: combinedText,
    imageDataUrls,
    pageCount,
    parseStatus: 'ok',
    parseNote: note,
  };
}

async function parseDocxFile(file: File): Promise<{
  extractedText: string;
  parseStatus: 'ok' | 'partial' | 'unreadable';
  parseNote?: string;
}> {
  const buffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer: buffer });
  const text = (result.value || '').trim();
  if (!text) {
    return {
      extractedText: '',
      parseStatus: 'unreadable',
      parseNote:
        'DOCX contained no readable text (it may only contain embedded images).',
    };
  }
  return {
    extractedText: text,
    parseStatus: 'ok',
    parseNote: `Extracted ${text.split(/\s+/).length} words from DOCX.`,
  };
}

export async function parseProjectFile(
  file: File
): Promise<UploadedProjectFile> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const kind = detectFileKind(file);

  if (!kind) {
    return {
      id,
      name: file.name,
      kind: 'text',
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      extractedText: '',
      parseStatus: 'unreadable',
      parseNote: `Unsupported file format (${file.name}). Upload PDF, DOCX, images, code, or text files.`,
    };
  }

  try {
    if (kind === 'pdf') {
      const pdfResult = await parsePdfFile(file);
      return {
        id,
        name: file.name,
        kind: 'pdf',
        mimeType: file.type || 'application/pdf',
        size: file.size,
        extractedText: pdfResult.extractedText,
        imageDataUrls: pdfResult.imageDataUrls,
        pageCount: pdfResult.pageCount,
        parseStatus: pdfResult.parseStatus,
        parseNote: pdfResult.parseNote,
      };
    }

    if (kind === 'docx') {
      const docxResult = await parseDocxFile(file);
      return {
        id,
        name: file.name,
        kind: 'docx',
        mimeType:
          file.type ||
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        size: file.size,
        extractedText: docxResult.extractedText,
        parseStatus: docxResult.parseStatus,
        parseNote: docxResult.parseNote,
      };
    }

    if (kind === 'image') {
      const dataUrl = await readFileAsDataUrl(file);
      return {
        id,
        name: file.name,
        kind: 'image',
        mimeType: file.type || 'image/jpeg',
        size: file.size,
        extractedText: `[Image file attached: ${file.name}]`,
        imageDataUrls: [dataUrl],
        parseStatus: 'ok',
        parseNote: 'Image ready for Gemini multimodal inspection.',
      };
    }

    // code or text
    const rawText = await file.text();
    const cleaned = rawText.trim();
    return {
      id,
      name: file.name,
      kind,
      mimeType: file.type || 'text/plain',
      size: file.size,
      extractedText: cleaned,
      parseStatus: cleaned ? 'ok' : 'unreadable',
      parseNote: cleaned
        ? `${cleaned.split('\n').length} lines read.`
        : 'File was empty.',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown read error';
    return {
      id,
      name: file.name,
      kind,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      extractedText: '',
      parseStatus: 'unreadable',
      parseNote: `Could not read file: ${message}`,
    };
  }
}

export function buildProjectTextBundle(
  files: UploadedProjectFile[],
  typedNotes: string
): string {
  const sections: string[] = [];

  for (const f of files) {
    const header = `=== FILE: ${f.name} (${f.kind.toUpperCase()}, status: ${f.parseStatus}) ===`;
    const note = f.parseNote ? `[Parser note: ${f.parseNote}]` : '';
    const body = f.extractedText
      ? f.extractedText.slice(0, 35000)
      : '[NO TEXT EXTRACTED]';
    sections.push(`${header}\n${note}\n${body}`.trim());
  }

  if (typedNotes.trim()) {
    sections.push(`=== TYPED PROJECT NOTES / TEXT ===\n${typedNotes.trim()}`);
  }

  // Cap total text reasonably (~90k chars) while keeping multi-file context rich
  return sections.join('\n\n').slice(0, 95000);
}

export function collectProjectImages(
  files: UploadedProjectFile[],
  maxImages = 10
): Array<{ mimeType: string; data: string; label: string }> {
  const images: Array<{ mimeType: string; data: string; label: string }> = [];
  for (const f of files) {
    if (!f.imageDataUrls) continue;
    f.imageDataUrls.forEach((dataUrl, idx) => {
      if (images.length >= maxImages) return;
      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        images.push({
          mimeType: match[1],
          data: match[2],
          label:
            f.kind === 'pdf'
              ? `${f.name} (visual page ${idx + 1})`
              : f.name,
        });
      }
    });
  }
  return images;
}
