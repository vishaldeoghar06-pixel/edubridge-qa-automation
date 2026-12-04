import { z } from 'zod';

/**
 * Response schemas for the Moodle functions the framework uses. They describe the fields
 * we rely on; `.passthrough()` keeps the rest so a Moodle upgrade that *adds* fields does not
 * break tests, while a removed or retyped field does.
 */

export const MoodleExceptionSchema = z.object({
  exception: z.string(),
  errorcode: z.string(),
  message: z.string(),
  debuginfo: z.string().optional(),
});

export const TokenSuccessSchema = z
  .object({ token: z.string().regex(/^[a-f0-9]{32}$/), privatetoken: z.string().nullish() })
  .passthrough();

export const TokenErrorSchema = z
  .object({ error: z.string(), errorcode: z.string() })
  .passthrough();

export const WarningSchema = z
  .object({
    item: z.string().optional(),
    itemid: z.number().optional(),
    warningcode: z.string(),
    message: z.string(),
  })
  .passthrough();

export const SiteInfoSchema = z
  .object({
    sitename: z.string(),
    username: z.string(),
    firstname: z.string(),
    lastname: z.string(),
    fullname: z.string(),
    userid: z.number().int().positive(),
    siteurl: z.string().url(),
    release: z.string(),
    version: z.string(),
    functions: z.array(z.object({ name: z.string(), version: z.string() }).passthrough()),
  })
  .passthrough();
export type SiteInfo = z.infer<typeof SiteInfoSchema>;

export const CreatedCourseSchema = z.object({
  id: z.number().int().positive(),
  shortname: z.string(),
});
export const CreateCoursesResponseSchema = z.array(CreatedCourseSchema).min(1);

export const CourseSchema = z
  .object({
    id: z.number().int().positive(),
    fullname: z.string(),
    shortname: z.string(),
    categoryid: z.number().int(),
    summary: z.string().optional(),
    format: z.string().optional(),
    visible: z.number().int().optional(),
    enablecompletion: z.union([z.boolean(), z.number()]).optional(),
  })
  .passthrough();
export type Course = z.infer<typeof CourseSchema>;

export const CoursesByFieldSchema = z.object({
  courses: z.array(CourseSchema),
  warnings: z.array(WarningSchema).optional(),
});

export const SearchCoursesSchema = z
  .object({ total: z.number().int(), courses: z.array(CourseSchema.partial({ categoryid: true })) })
  .passthrough();

export const DeleteCoursesSchema = z.object({ warnings: z.array(WarningSchema) });

export const CreatedCategorySchema = z
  .array(z.object({ id: z.number().int(), name: z.string() }))
  .min(1);

export const CategorySchema = z
  .object({ id: z.number().int(), name: z.string(), parent: z.number().int() })
  .passthrough();
export const CategoriesSchema = z.array(CategorySchema);

export const CreatedUserSchema = z.object({
  id: z.number().int().positive(),
  username: z.string(),
});
export const CreateUsersResponseSchema = z.array(CreatedUserSchema).min(1);

export const UserSchema = z
  .object({
    id: z.number().int().positive(),
    username: z.string(),
    firstname: z.string(),
    lastname: z.string(),
    fullname: z.string(),
    email: z.string().optional(),
  })
  .passthrough();
export type MoodleUser = z.infer<typeof UserSchema>;
export const UsersSchema = z.array(UserSchema);

export const GetUsersSchema = z.object({
  users: z.array(UserSchema),
  warnings: z.array(WarningSchema),
});

export const EnrolledUserSchema = z
  .object({
    id: z.number().int(),
    username: z.string().optional(),
    fullname: z.string(),
    roles: z
      .array(z.object({ roleid: z.number().int(), shortname: z.string() }).passthrough())
      .optional(),
  })
  .passthrough();
export const EnrolledUsersSchema = z.array(EnrolledUserSchema);

export const ModuleSchema = z
  .object({
    id: z.number().int(),
    name: z.string(),
    modname: z.string(),
    instance: z.number().int().optional(),
  })
  .passthrough();
export const SectionSchema = z
  .object({
    id: z.number().int(),
    name: z.string(),
    section: z.number().int().optional(),
    modules: z.array(ModuleSchema),
  })
  .passthrough();
export const CourseContentsSchema = z.array(SectionSchema);
export type CourseSection = z.infer<typeof SectionSchema>;

export const AssignmentSchema = z
  .object({
    id: z.number().int(),
    cmid: z.number().int(),
    course: z.number().int(),
    name: z.string(),
    duedate: z.number().int().optional(),
    configs: z
      .array(
        z
          .object({ plugin: z.string(), subtype: z.string(), name: z.string(), value: z.string() })
          .passthrough(),
      )
      .optional(),
  })
  .passthrough();
export type Assignment = z.infer<typeof AssignmentSchema>;
export const AssignmentsResponseSchema = z.object({
  courses: z.array(
    z
      .object({
        id: z.number().int(),
        fullname: z.string(),
        assignments: z.array(AssignmentSchema),
      })
      .passthrough(),
  ),
  warnings: z.array(WarningSchema),
});

export const PagesResponseSchema = z.object({
  pages: z.array(
    z
      .object({
        id: z.number().int(),
        coursemodule: z.number().int(),
        course: z.number().int(),
        name: z.string(),
        content: z.string(),
      })
      .passthrough(),
  ),
  warnings: z.array(WarningSchema),
});

/** mod_assign_save_submission / submit_for_grading return a bare list of warnings. */
export const WarningListSchema = z.array(WarningSchema);

/** Functions that return nothing (enrol, delete users...) answer with JSON `null`. */
export const VoidSchema = z.null();

export const QuizzesResponseSchema = z.object({
  quizzes: z.array(
    z
      .object({
        id: z.number().int(),
        coursemodule: z.number().int(),
        name: z.string(),
        grade: z.number(),
        sumgrades: z.number(),
      })
      .passthrough(),
  ),
  warnings: z.array(WarningSchema).optional(),
});
