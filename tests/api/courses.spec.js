import { test, expect } from '../../fixtures/index.js';
import { MoodleApiError } from '../../api/errors.js';
import { CourseSchema } from '../../api/schemas/moodle.js';
import { COURSE_FULLNAME_API_MAX, nameOfLength } from '../../data/api-cases.js';
import { runMarker } from '../../utils/run-id.js';

test.describe('Courses', { tag: ['@api'] }, () => {
  test(
    'API-04 a created course is returned by get_courses_by_field with every field sent',
    { tag: ['@smoke'] },
    async ({ factory, api }) => {
      const course = await factory.course({
        summary: 'Boundary values and equivalence classes.',
        numsections: 4,
      });

      const fetched = await api.getCourseBy('shortname', course.shortname);

      expect(CourseSchema.safeParse(fetched).success).toBe(true);
      expect(fetched).toMatchObject({
        id: course.id,
        fullname: course.fullname,
        shortname: course.shortname,
        categoryid: course.categoryid,
        format: course.format,
      });
      expect(fetched?.summary).toContain('Boundary values and equivalence classes.');
    },
  );

  test(
    'API-05a a duplicate short name is rejected with errorcode shortnametaken',
    { tag: ['@negative'] },
    async ({ factory, api }) => {
      const existing = await factory.course();

      const error = await api.client.callExpectingError('core_course_create_courses', {
        courses: [
          {
            fullname: `${runMarker} duplicate`,
            shortname: existing.shortname,
            categoryid: existing.categoryid,
          },
        ],
      });

      expect(error).toBeInstanceOf(MoodleApiError);
      expect(error).toMatchObject({ errorcode: 'shortnametaken' });
    },
  );

  test(
    `API-05b a full name of exactly ${COURSE_FULLNAME_API_MAX} characters is accepted`,
    { tag: ['@negative'] },
    async ({ factory, api }) => {
      const fullname = nameOfLength(runMarker, COURSE_FULLNAME_API_MAX);

      const course = await factory.course({ fullname });

      expect((await api.getCourseBy('id', course.id))?.fullname).toHaveLength(
        COURSE_FULLNAME_API_MAX,
      );
    },
  );

  test(
    `API-05c a full name of ${COURSE_FULLNAME_API_MAX + 1} characters is rejected and nothing is created`,
    { tag: ['@negative'] },
    async ({ factory, api }) => {
      const category = await factory.category();
      const shortname = `${category.idnumber}long`;

      const error = await api.client.callExpectingError('core_course_create_courses', {
        courses: [
          {
            fullname: nameOfLength(runMarker, COURSE_FULLNAME_API_MAX + 1),
            shortname,
            categoryid: category.id,
          },
        ],
      });

      expect(error).toBeInstanceOf(MoodleApiError);
      expect(await api.getCourseBy('shortname', shortname)).toBeUndefined();
    },
  );

  test('API-08 get_contents returns the sections and modules the course was populated with', async ({
    factory,
    seeder,
    api,
  }) => {
    const course = await factory.course({ numsections: 2 });
    const pageA = await seeder.page(course.id, 'Lesson A', 'Content A');
    const pageB = await seeder.page(course.id, 'Lesson B', 'Content B');

    const sections = await api.getContents(course.id);

    expect(sections.map((s) => s.section)).toEqual([0, 1, 2]);
    const general = sections.find((s) => s.section === 0);
    expect(general?.modules.map((m) => ({ id: m.id, name: m.name, modname: m.modname }))).toEqual(
      expect.arrayContaining([
        { id: pageA.cmid, name: 'Lesson A', modname: 'page' },
        { id: pageB.cmid, name: 'Lesson B', modname: 'page' },
      ]),
    );
    expect(sections.filter((s) => s.section !== 0).flatMap((s) => s.modules)).toEqual([]);
  });
});
