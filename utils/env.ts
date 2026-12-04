import 'dotenv/config';
import { z } from 'zod';

/**
 * Single, validated view of the environment. Everything that differs between the
 * public sandbox, a local Docker Moodle and CI comes from here, so switching target
 * is a matter of changing environment variables only.
 */
const EnvSchema = z.object({
  MOODLE_BASE_URL: z
    .string()
    .url()
    .default('https://sandbox.moodledemo.net')
    .transform((u) => u.replace(/\/+$/, '')),
  MOODLE_ADMIN_USERNAME: z.string().min(1).default('admin'),
  MOODLE_ADMIN_PASSWORD: z.string().default(''),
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
    .transform((v) => v === 'true' || v === '1'),

  AI_MODE: z.enum(['mock', 'live']).default('mock'),
  AI_BASE_URL: z.string().default(''),
  AI_PASS_THRESHOLD: z.coerce.number().min(0).max(1).default(0.9),
  AI_LATENCY_BUDGET_MS: z.coerce.number().int().positive().default(3000),
  LLM_PROVIDER: z.enum(['openai', 'anthropic']).default('openai'),
  LLM_API_KEY: z.string().default(''),
  LLM_MODEL: z.string().default('gpt-4o-mini'),
  LLM_BASE_URL: z.string().default('https://api.openai.com/v1'),
});

export type Env = z.infer<typeof EnvSchema>;

export const env: Env = EnvSchema.parse(process.env);

export type Role = 'admin' | 'teacher' | 'student';

export interface Credentials {
  username: string;
  password: string;
}

/**
 * Returns credentials for a built-in role and fails with an actionable message
 * when the secret was not supplied (we never fall back to a hard-coded password).
 */
export function credentialsFor(role: Role): Credentials {
  const map: Record<Role, Credentials> = {
    admin: { username: env.MOODLE_ADMIN_USERNAME, password: env.MOODLE_ADMIN_PASSWORD },
    teacher: { username: env.MOODLE_TEACHER_USERNAME, password: env.MOODLE_TEACHER_PASSWORD },
    student: { username: env.MOODLE_STUDENT_USERNAME, password: env.MOODLE_STUDENT_PASSWORD },
  };
  const creds = map[role];
  if (!creds.password) {
    throw new Error(
      `MOODLE_${role.toUpperCase()}_PASSWORD is not set. Copy .env.example to .env (locally) ` +
        `or define the repository secret (CI).`,
    );
  }
  return creds;
}

export function generatedUserPassword(): string {
  if (!env.MOODLE_GENERATED_USER_PASSWORD) {
    throw new Error('MOODLE_GENERATED_USER_PASSWORD is not set (see .env.example).');
  }
  return env.MOODLE_GENERATED_USER_PASSWORD;
}
