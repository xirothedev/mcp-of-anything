import { z } from 'zod';
import { defineTool, type ToolDefinition } from '../types';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

const HASHES = { sha1: 'SHA-1', sha256: 'SHA-256', sha512: 'SHA-512' } as const;

function decodeSegment(segment: string): unknown {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(decoder.decode(fromBase64(normalized)));
}

export const encodingTools: ToolDefinition[] = [
  defineTool({
    name: 'base64_encode',
    group: 'encoding',
    summary: 'Encode text to base64 (UTF-8 safe).',
    availability: 'free',
    input: z.object({ text: z.string() }),
    run: ({ text }) => toBase64(encoder.encode(text)),
  }),
  defineTool({
    name: 'base64_decode',
    group: 'encoding',
    summary: 'Decode base64 to UTF-8 text.',
    availability: 'free',
    input: z.object({ text: z.string() }),
    run: ({ text }) => decoder.decode(fromBase64(text)),
  }),
  defineTool({
    name: 'url_encode',
    group: 'encoding',
    summary: 'Percent-encode text for use in a URL.',
    availability: 'free',
    input: z.object({ text: z.string() }),
    run: ({ text }) => encodeURIComponent(text),
  }),
  defineTool({
    name: 'url_decode',
    group: 'encoding',
    summary: 'Decode a percent-encoded URL component.',
    availability: 'free',
    input: z.object({ text: z.string() }),
    run: ({ text }) => decodeURIComponent(text),
  }),
  defineTool({
    name: 'hash',
    group: 'encoding',
    summary: 'Hash text with SHA-1, SHA-256 or SHA-512 (hex digest).',
    availability: 'free',
    input: z.object({
      text: z.string(),
      algorithm: z.enum(['sha1', 'sha256', 'sha512']).default('sha256'),
    }),
    run: async ({ text, algorithm }) => {
      const digest = await crypto.subtle.digest(HASHES[algorithm], encoder.encode(text));
      return toHex(new Uint8Array(digest));
    },
  }),
  defineTool({
    name: 'jwt_decode',
    group: 'encoding',
    summary: 'Decode a JWT header and payload, and report whether it is expired.',
    availability: 'free',
    input: z.object({ token: z.string() }),
    run: ({ token }) => {
      const parts = token.split('.');
      if (parts.length < 2 || !parts[0] || !parts[1]) throw new Error('not a JWT');
      const header = decodeSegment(parts[0]);
      const payload = decodeSegment(parts[1]);
      const exp =
        typeof payload === 'object' && payload !== null && 'exp' in payload
          ? payload.exp
          : undefined;
      return {
        header,
        payload,
        expired: typeof exp === 'number' ? exp * 1000 < Date.now() : false,
      };
    },
  }),
];
