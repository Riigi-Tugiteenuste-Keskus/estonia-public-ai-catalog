import { SITE_URL } from './repository.js';

const text = (description) => ({ type: 'string', description });
const identifiers = (description) => ({
  type: 'array',
  description,
  items: { $ref: '#/$defs/identifiers/items' },
  uniqueItems: true,
});

const ADDED_FIELDS = {
  section: text('Topic, which is the folder of the file.'),
  page: { ...text('Page of the entry.'), format: 'uri' },
  data_from: identifiers('Entries whose data the item uses.'),
  used_by: identifiers('Entries that use the data of this one.'),
  part_of: identifiers('Larger systems or programmes that the item belongs to.'),
  parts: identifiers('Entries that belong to this one.'),
  keywords: {
    type: 'array',
    description: 'Other words for a search, mostly in Estonian.',
    items: { type: 'string' },
  },
};

/** Only MCP servers with a public address have this field. */
const MCP_CHECK = {
  type: 'object',
  description: 'What the server answered to a client without an account, when a maintainer last recorded it.',
  properties: {
    checked: { type: 'string', format: 'date' },
    result: {
      description:
        '"tools" when the server listed its tools, and "sign-in" when it asked for an account first.',
      enum: ['tools', 'sign-in'],
    },
    server: text('Name that the server gives itself.'),
    version: text('Version that the server names.'),
    protocol: text('Version of the Model Context Protocol that the server chose.'),
    tools: { type: 'array', description: 'Names of the tools.', items: { type: 'string' } },
  },
  required: ['checked', 'result'],
  additionalProperties: false,
};

/**
 * JSON Schema of catalog.json, made from the schema of the entry files, so that the two stay in step.
 * The definition "item" also describes the file of a single entry.
 *
 * @param {object} entrySchema Content of schema/entry.schema.json.
 */
export function toCatalogSchema(entrySchema) {
  const { $schema, ...fields } = entrySchema.properties;
  return {
    $schema: entrySchema.$schema,
    $id: `${SITE_URL}schema/catalog.schema.json`,
    title: 'Catalog download',
    description:
      'Content of catalog.json. Changes that break a reader raise the first number of the version.',
    type: 'object',
    properties: {
      metadata: {
        type: 'object',
        properties: {
          title: text('Name of the catalog.'),
          version: text('Version of the catalog, described in CHANGELOG.md.'),
          revision: { type: ['string', 'null'], description: 'Git commit that the file was built from.' },
          checked: { ...text('Latest day on which an entry was compared with its sources.'), format: 'date' },
          item_count: { type: 'integer' },
        },
        required: ['title', 'version', 'revision', 'checked', 'schema', 'item_count', 'counts', 'notes'],
      },
      labels: { type: 'object', description: 'Labels and definitions of the values in the entries.' },
      items: { type: 'array', items: { $ref: '#/$defs/item' } },
      data_portal_mcp: { type: 'object', description: 'Tools of the MCP server of the data portal.' },
      source_comparison: { type: 'object', description: 'Comparison of seven data sources.' },
      eesti_ai: { type: 'object', description: 'Budget lines and next steps of the Eesti.ai projects.' },
    },
    required: ['metadata', 'labels', 'items', 'data_portal_mcp', 'source_comparison', 'eesti_ai'],
    $defs: {
      ...entrySchema.$defs,
      item: {
        type: 'object',
        properties: { ...fields, ...ADDED_FIELDS, mcp_check: MCP_CHECK },
        required: [...entrySchema.required, ...Object.keys(ADDED_FIELDS)],
        additionalProperties: false,
      },
    },
  };
}
