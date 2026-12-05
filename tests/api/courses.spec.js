import { MoodleApiError } from '../../api/errors.js';
import { COURSE_FULLNAME_MAX } from '../../data/api/api-cases.js';
import { buildAssignment, buildCourse } from '../../data/shared/builders.js';
import { expect, test } from '../../fixtures/api.js';

test.describe('API courses and contents @api', () => {
  test('API-04 create course then get by shortname returns all fields @smoke', async ({
    api,
    factory,
  }) => {
    const created = await factory.course();
    const fetched = await api.getCourseByShortName(created.shortname);

    expect(fetched).not.toBeNull();
    expect(fetched.id).toBe(created.id);
    expect(fetched.fullname).toBe(created.fullname);
    expect(fetched.shortname).toBe(created.shortname);
    expect(fetched.categoryid).toBe(created.categoryid);
    expect(fetched.summary).toContain(created.summary);
  });

  test('API-05a duplicate course shortname returns typed error @negative', async ({
    api,
    factory,
  }) => {
    const first = await factory.course();
    const error = await api.client.callExpectingError('core_course_create_courses', {
      courses: [
        { fullname: `${first.fullname} Duplicate`, shortname: first.shortname, categoryid: 1 },
      ],
    });

    expect(error).toBeInstanceOf(MoodleApiError);
    expect(error.errorcode).toBe('shortnametaken');
  });

  test('API-05b course fullname at maximum length succeeds', async ({ api, factory }, testInfo) => {
    const maxFullname = 'M'.repeat(COURSE_FULLNAME_MAX);
    const created = await factory.course({ fullname: maxFullname });
    const fetched = await api.getCourseByShortName(created.shortname);

    expect(fetched).not.toBeNull();
    expect(fetched.fullname).toHaveLength(COURSE_FULLNAME_MAX);
    expect(testInfo.workerIndex).toBeGreaterThanOrEqual(0);
  });

  test('API-05c course fullname one over maximum length fails @negative', async ({
    api,
  }, testInfo) => {
    const tooLongCourse = buildCourse(testInfo.workerIndex, {
      fullname: 'X'.repeat(COURSE_FULLNAME_MAX + 1),
    });
    const error = await api.client.callExpectingError('core_course_create_courses', {
      courses: [tooLongCourse],
    });

    expect(error).toBeInstanceOf(MoodleApiError);
  });

  test('API-08 core_course_get_contents returns sections and seeded assignment module', async ({
    api,
    factory,
    seeder,
  }, testInfo) => {
    const course = await factory.course();
    const assignment = await seeder.assignment(course.id, buildAssignment(testInfo.workerIndex));

    const sections = await api.getCourseContents(course.id);
    expect(sections.length).toBeGreaterThan(0);

    const modules = sections.flatMap((section) => section.modules);
    const found = modules.find((mod) => mod.id === assignment.cmid);
    expect(found).toBeDefined();
    expect(found.name).toBe(assignment.name);
    expect(found.modname).toBe('assign');
  });
});
