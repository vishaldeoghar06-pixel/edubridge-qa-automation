import { z } from 'zod';

export const SiteInfoSchema = z.object({
  sitename: z.string(),
  username: z.string(),
  firstname: z.string(),
  lastname: z.string(),
  fullname: z.string(),
  userid: z.number().int().positive(),
  release: z.string().optional(),
  functions: z.array(z.object({ name: z.string() })).optional(),
});

export const CreatedCoursesSchema = z.array(
  z.object({
    id: z.number().int().positive(),
    shortname: z.string(),
  }),
);

const CourseRecordSchema = z.object({
  id: z.number().int().positive(),
  shortname: z.string(),
  fullname: z.string(),
  categoryid: z.number().int().nonnegative(),
  summary: z.string().optional(),
});

export const CoursesByFieldSchema = z.object({
  courses: z.array(CourseRecordSchema),
});

export const CreatedUsersSchema = z.array(
  z.object({
    id: z.number().int().positive(),
    username: z.string(),
  }),
);

const UserRecordSchema = z.object({
  id: z.number().int().positive(),
  username: z.string(),
  fullname: z.string(),
  email: z.string().optional(),
});

export const GetUsersResponseSchema = z.object({
  users: z.array(UserRecordSchema),
});

export const EnrolledUsersSchema = z.array(
  z.object({
    id: z.number().int().positive(),
    username: z.string().optional(),
    fullname: z.string(),
    roles: z
      .array(
        z.object({
          roleid: z.number().int(),
          shortname: z.string(),
        }),
      )
      .optional(),
  }),
);

export const TokenResponseSchema = z.object({
  token: z.string().min(1),
});

export const CourseSectionsSchema = z.array(
  z.object({
    id: z.number().int(),
    name: z.string(),
    modules: z
      .array(
        z.object({
          id: z.number().int().positive(),
          name: z.string(),
          modname: z.string(),
          instance: z.number().int().optional(),
        }),
      )
      .default([]),
  }),
);

export const CourseCategoriesSchema = z.array(
  z.object({
    id: z.number().int().positive(),
    name: z.string(),
  }),
);

export const AssignmentsByCoursesSchema = z.object({
  courses: z.array(
    z.object({
      id: z.number().int().positive(),
      fullname: z.string(),
      shortname: z.string(),
      assignments: z.array(
        z.object({
          id: z.number().int().positive(),
          cmid: z.number().int().positive(),
          name: z.string(),
        }),
      ),
    }),
  ),
});
