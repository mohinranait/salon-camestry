import type { Field } from './fields';

// Form definitions for the editable collections. Rendered by the same field
// engine as page sections.

export const MILESTONE_FIELDS: Field[] = [
  { type: 'text', name: 'title', label: 'Phase title', placeholder: 'Framing & Plumbing' },
  { type: 'text', name: 'dateLabel', label: 'Date / month', placeholder: 'January 2027' },
  {
    type: 'select',
    name: 'status',
    label: 'Status badge',
    options: [
      { value: 'completed', label: 'Completed' },
      { value: 'in-progress', label: 'In progress' },
      { value: 'upcoming', label: 'Upcoming' },
    ],
  },
  { type: 'richtext', name: 'caption', label: 'Short update caption', rows: 4 },
  {
    type: 'gallery',
    name: 'gallery',
    label: 'Photos & walkthrough videos',
    accept: 'any',
    help: 'Progress photos, finish samples and videos. Swap in finished walkthroughs at launch.',
  },
];

const EXCLUDE_IN_ADMIN = /^not\s+sure/i;

function buildDynamicOptions(
  configured: string[],
  existingValues: string[] = [],
  aliases: Record<string, string> = {},
): { value: string; label: string }[] {
  const seen = new Set<string>();
  const options: { value: string; label: string }[] = [];

  for (const raw of configured) {
    const label = raw.trim();
    if (!label || EXCLUDE_IN_ADMIN.test(label)) continue;
    const value = aliases[label.toLowerCase()] ?? label;
    if (!seen.has(value)) {
      seen.add(value);
      options.push({ value, label });
    }
  }

  for (const raw of existingValues) {
    const value = raw.trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    const label =
      value === 'wet-dry'
        ? 'Dry & Wet'
        : value.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    options.push({ value, label });
  }

  return options;
}

const SIZE_ALIASES: Record<string, string> = {
  single: 'single',
  double: 'double',
};

const SUITE_TYPE_ALIASES: Record<string, string> = {
  dry: 'dry',
  wet: 'wet',
  'wet (with shampoo bowl)': 'wet',
  'dry & wet': 'wet-dry',
  'wet & dry': 'wet-dry',
};

export function suiteFields({
  suiteSizes,
  suiteTypes,
  existingSizes = [],
  existingTypes = [],
}: {
  suiteSizes: string[];
  suiteTypes: string[];
  existingSizes?: string[];
  existingTypes?: string[];
}): Field[] {
  const sizeOptions = buildDynamicOptions(suiteSizes, existingSizes, SIZE_ALIASES);
  const typeOptions = buildDynamicOptions(suiteTypes, existingTypes, SUITE_TYPE_ALIASES);
  return [
    { type: 'text', name: 'name', label: 'Suite type name', placeholder: 'Single Wet Suite' },
    { type: 'select', name: 'size', label: 'Size', options: sizeOptions },
    { type: 'select', name: 'wetDry', label: 'Wet or dry', options: typeOptions },
    { type: 'number', name: 'count', label: 'Number of suites of this type', min: 0 },
    { type: 'number', name: 'available', label: 'Still available', min: 0 },
    { type: 'text', name: 'sqft', label: 'Approx. size', placeholder: '120–140 sq ft' },
    { type: 'text', name: 'priceLabel', label: 'Pricing label', placeholder: 'From $XXX / week or "Pricing on tour"' },
    { type: 'textarea', name: 'summary', label: 'One-line summary', rows: 2 },
    { type: 'richtext', name: 'description', label: 'Description', rows: 4 },
    { type: 'stringList', name: 'features', label: 'Included furnishings & features', help: 'One per line' },
    { type: 'image', name: 'image', label: 'Main image', accept: 'image' },
    { type: 'gallery', name: 'gallery', label: 'More photos', accept: 'image', help: 'Extra angles or variants shown in the photo slider when visitors click this suite image.' },
    { type: 'boolean', name: 'published', label: 'Show on website' },
  ];
}

export function memberFields(specialties: string[], existingSpecialties: string[] = []): Field[] {
  return [
    { type: 'text', name: 'name', label: 'Pro name' },
    { type: 'text', name: 'businessName', label: 'Business name' },
    { type: 'text', name: 'suiteNumber', label: 'Suite number', placeholder: '07' },
    { type: 'select', name: 'specialty', label: 'Specialty category', options: buildDynamicOptions(specialties, existingSpecialties) },
    { type: 'stringList', name: 'services', label: 'Services offered', help: 'One service per line, e.g. Silk Press, Color & Balayage' },
    { type: 'text', name: 'phone', label: 'Phone number', placeholder: '(404) 555-0100' },
    { type: 'text', name: 'email', label: 'Contact email', placeholder: 'pro@example.com' },
    { type: 'image', name: 'headshot', label: 'Headshot', accept: 'image' },
    { type: 'textarea', name: 'bio', label: 'Short bio', rows: 4 },
    { type: 'text', name: 'instagram', label: 'Instagram handle', placeholder: 'yourhandle' },
    { type: 'text', name: 'bookingUrl', label: 'External booking URL', placeholder: 'https://glossgenius.com/…', help: 'GlossGenius, Vagaro, Square, Booksy or any booking link' },
    { type: 'boolean', name: 'featured', label: 'Featured pro' },
    { type: 'boolean', name: 'published', label: 'Show in directory' },
  ];
}
