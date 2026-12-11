export interface ToolRow {
  name: string;
  group: string;
  summary: string;
  availability: 'free' | 'paid';
}

export const TOOLS: ToolRow[] = [
  {
    name: 'base64_encode',
    group: 'encoding',
    summary: 'Encode text to base64.',
    availability: 'free',
  },
  { name: 'hash', group: 'encoding', summary: 'SHA-1/256/512 hex digest.', availability: 'free' },
  {
    name: 'jwt_decode',
    group: 'encoding',
    summary: 'Decode a JWT and report expiry.',
    availability: 'free',
  },
  {
    name: 'strip_markdown',
    group: 'text',
    summary: 'Remove markdown syntax.',
    availability: 'free',
  },
  {
    name: 'word_count',
    group: 'text',
    summary: 'Words, characters, lines, sentences.',
    availability: 'free',
  },
  {
    name: 'regex_test',
    group: 'dev',
    summary: 'Matches, groups and replacement.',
    availability: 'free',
  },
  {
    name: 'json_format',
    group: 'dev',
    summary: 'Validate and pretty-print JSON.',
    availability: 'free',
  },
  { name: 'bmi', group: 'calculators', summary: 'BMI with WHO category.', availability: 'free' },
  {
    name: 'tdee',
    group: 'calculators',
    summary: 'Mifflin-St Jeor BMR and TDEE.',
    availability: 'free',
  },
  {
    name: 'currency_convert',
    group: 'finance',
    summary: 'Live ECB reference rates.',
    availability: 'free',
  },
  { name: 'dns_lookup', group: 'network', summary: 'DNS records over DoH.', availability: 'free' },
  {
    name: 'platform_limits',
    group: 'platform',
    summary: 'Text limits per platform.',
    availability: 'free',
  },
];

export interface GroupRow {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  paid: boolean;
}

export const GROUPS: GroupRow[] = [
  {
    id: 'text',
    name: 'Text',
    description: 'Markdown cleanup, counts and casing.',
    enabled: true,
    paid: false,
  },
  {
    id: 'encoding',
    name: 'Encoding',
    description: 'Base64, URL encoding, hashes and JWT.',
    enabled: true,
    paid: false,
  },
  {
    id: 'time',
    name: 'Time',
    description: 'Timezone conversion and timestamps.',
    enabled: true,
    paid: false,
  },
  {
    id: 'calculators',
    name: 'Calculators',
    description: 'BMI, TDEE and formula helpers.',
    enabled: true,
    paid: false,
  },
  {
    id: 'network',
    name: 'Network',
    description: 'DNS, IP, domain and port lookups.',
    enabled: true,
    paid: false,
  },
  {
    id: 'seo',
    name: 'SEO',
    description: 'Link previews, meta audits and UTM.',
    enabled: true,
    paid: false,
  },
  {
    id: 'platform',
    name: 'Platform',
    description: 'Text and image limits per platform.',
    enabled: true,
    paid: false,
  },
  {
    id: 'dev',
    name: 'Developer',
    description: 'Regex, JSON and fake data.',
    enabled: true,
    paid: false,
  },
  {
    id: 'finance',
    name: 'Finance',
    description: 'Currency, ROI and invoice maths.',
    enabled: true,
    paid: false,
  },
  {
    id: 'media',
    name: 'Media',
    description: 'Download and transform media.',
    enabled: false,
    paid: true,
  },
  { id: 'ai', name: 'AI', description: 'TTS, STT and OCR.', enabled: false, paid: true },
  {
    id: 'documents',
    name: 'Documents',
    description: 'PDF, Office and e-book conversion.',
    enabled: false,
    paid: true,
  },
  {
    id: 'social',
    name: 'Social',
    description: 'Post to social platforms.',
    enabled: false,
    paid: true,
  },
];

export interface KeyRow {
  id: string;
  name: string;
  prefix: string;
  tier: 'free' | 'pro';
  created: string;
  lastUsed: string;
  requests: string;
}

export const KEYS: KeyRow[] = [
  {
    id: 'k1',
    name: 'Claude Desktop',
    prefix: 'mcp_live_7f3a',
    tier: 'free',
    created: '2026-12-11',
    lastUsed: '2 min ago',
    requests: '1,284',
  },
  {
    id: 'k2',
    name: 'OpenCode',
    prefix: 'mcp_live_c21d',
    tier: 'pro',
    created: '2026-12-11',
    lastUsed: '1 hour ago',
    requests: '8,902',
  },
  {
    id: 'k3',
    name: 'CI smoke test',
    prefix: 'mcp_live_90be',
    tier: 'free',
    created: '2026-12-10',
    lastUsed: 'yesterday',
    requests: '42',
  },
];

export const METRICS = [
  { label: 'Requests today', value: '1,284', hint: 'of 20,000 soft budget' },
  { label: 'Tools available', value: '12', hint: 'across 9 enabled groups' },
  { label: 'Active keys', value: '3', hint: '2 free, 1 pro' },
  { label: 'Monthly actives', value: '12', hint: 'goal 100' },
];

export const ACTIVITY = [
  { tool: 'dns_lookup', key: 'Claude Desktop', status: 'ok', ms: '84 ms', when: '2 min ago' },
  { tool: 'currency_convert', key: 'OpenCode', status: 'ok', ms: '212 ms', when: '12 min ago' },
  { tool: 'execute', key: 'OpenCode', status: 'ok', ms: '31 ms', when: '18 min ago' },
  { tool: 'bmi', key: 'CI smoke test', status: 'error', ms: '3 ms', when: '1 hour ago' },
  { tool: 'hash', key: 'Claude Desktop', status: 'ok', ms: '5 ms', when: '1 hour ago' },
];
