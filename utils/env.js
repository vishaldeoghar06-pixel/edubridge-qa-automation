import 'dotenv/config';
import { z } from 'zod';

// Validate all environment variables once at startup so missing/invalid config fails early.
const EnvSchema = z.object({
  MOODLE_BASE_URL: z
    .string()
    .url()
    .default('https://sandbox.moodledemo.net')
    .transform((url) => url.replace(/\/+$/, '')),
  MOODLE_ADMIN_USERNAME: z.string().min(1).default('admin'),
  MOODLE_ADMIN_PASSWORD: z.string().default(''),
  MOODLE_MANAGER_USERNAME: z.string().min(1).default('manager'),
  MOODLE_MANAGER_PASSWORD: z.string().default(''),
  MOODLE_TEACHER_USERNAME: z.string().min(1).default('teacher'),
  MOODLE_TEACHER_PASSWORD: z.string().default(''),
  MOODLE_STUDENT_USERNAME: z.string().min(1).default('student'),
  MOODLE_STUDENT_PASSWORD: z.string().default(''),
  MOODLE_GENERATED_USER_PASSWORD: z.string().default(''),
  MOODLE_ADMIN_TOKEN: z.string().default(''),
  MOODLE_ROLE_STUDENT_ID: z.coerce.number().int().positive().default(5),
  MOODLE_ROLE_EDITINGTEACHER_ID: z.coerce.number().int().positive().default(3),
  RUN_ID: z.string().default(''),
  WORKERS: z.coerce.number().int().positive().optional(),
  RESET_GUARD_MINUTES: z.coerce.number().int().min(0).max(30).default(3),
  CI: z
    .string()
    .optional()
    .transform((value) => value === 'true' || value === '1'),
  AI_MODE: z.enum(['mock', 'live']).default('mock'),
  AI_BASE_URL: z.string().default(''),
  AI_PASS_THRESHOLD: z.coerce.number().min(0).max(1).default(0.9),
  AI_LATENCY_BUDGET_MS: z.coerce.number().int().positive().default(3000),
  LLM_PROVIDER: z.enum(['openai', 'anthropic']).default('openai'),
  LLM_API_KEY: z.string().default(''),
  LLM_MODEL: z.string().default('gpt-4o-mini'),
  LLM_BASE_URL: z.string().default('https://api.openai.com/v1'),
});

export const env = EnvSchema.parse(process.env);

/**
 * Return { username, password } for 'admin' | 'manager' | 'teacher' | 'student'.
 * Throws a clear message if the password env var is empty.
 */
export function getCredentials(role) {
  const credentials = {
    admin: { username: env.MOODLE_ADMIN_USERNAME, password: env.MOODLE_ADMIN_PASSWORD },
    manager: { username: env.MOODLE_MANAGER_USERNAME, password: env.MOODLE_MANAGER_PASSWORD },
    teacher: { username: env.MOODLE_TEACHER_USERNAME, password: env.MOODLE_TEACHER_PASSWORD },
    student: { username: env.MOODLE_STUDENT_USERNAME, password: env.MOODLE_STUDENT_PASSWORD },
  }[role];

  if (!credentials) {
    throw new Error(`Unknown Moodle role: ${role}`);
  }
  if (!credentials.password) {
    throw new Error(
      `MOODLE_${role.toUpperCase()}_PASSWORD is not set. Copy .env.example to .env and fill it in.`,
    );
  }
  return credentials;
}

/** Return the password used for factory-created test users. */
export function getGeneratedUserPassword() {
  if (!env.MOODLE_GENERATED_USER_PASSWORD) {
    throw new Error(
      'MOODLE_GENERATED_USER_PASSWORD is not set. Copy .env.example to .env and fill it in.',
    );
  }
  return env.MOODLE_GENERATED_USER_PASSWORD;
}
