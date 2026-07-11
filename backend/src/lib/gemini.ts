import { GoogleGenAI, Type } from '@google/genai';

let client: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set. Copy backend/.env.example to backend/.env and add your key.');
  }
  if (!client) {
    client = new GoogleGenAI({ apiKey });
  }
  return client;
}

export const GEMINI_MODEL = () => process.env.GEMINI_MODEL || 'gemini-2.5-flash';

const stringField = { type: Type.STRING } as const;

/**
 * Structured-output schema for one batch: forces the model to return every
 * CRM field on every row, so downstream code never deals with missing keys.
 */
export const EXTRACTION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    extracted: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          row_index: { type: Type.INTEGER },
          created_at: stringField,
          name: stringField,
          email: stringField,
          country_code: stringField,
          mobile_without_country_code: stringField,
          company: stringField,
          city: stringField,
          state: stringField,
          country: stringField,
          lead_owner: stringField,
          crm_status: stringField,
          crm_note: stringField,
          data_source: stringField,
          possession_time: stringField,
          description: stringField,
        },
        required: [
          'row_index',
          'created_at',
          'name',
          'email',
          'country_code',
          'mobile_without_country_code',
          'company',
          'city',
          'state',
          'country',
          'lead_owner',
          'crm_status',
          'crm_note',
          'data_source',
          'possession_time',
          'description',
        ],
      },
    },
  },
  required: ['extracted'],
} as const;
