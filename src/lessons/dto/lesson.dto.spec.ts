import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateLessonDto } from './create-lesson.dto';
import { UpdateLessonDto } from './update-lesson.dto';

async function parseCreate(body: Record<string, unknown>) {
  const dto = plainToInstance(CreateLessonDto, body);
  const errors = await validate(dto);
  return { dto, errors };
}

async function parseUpdate(body: Record<string, unknown>) {
  const dto = plainToInstance(UpdateLessonDto, body);
  const errors = await validate(dto);
  return { dto, errors };
}

describe('CreateLessonDto', () => {
  it('trims title and content and converts numeric fields', async () => {
    const { dto, errors } = await parseCreate({
      title: '  Introduction  ',
      content: '  Welcome to the course  ',
      courseId: '3',
      order: '1',
    });

    expect(errors).toHaveLength(0);
    expect(dto).toMatchObject({
      title: 'Introduction',
      content: 'Welcome to the course',
      courseId: 3,
      order: 1,
    });
  });

  it('accepts a lesson without an explicit order', async () => {
    const { dto, errors } = await parseCreate({
      title: 'Introduction',
      content: 'Welcome',
      courseId: 3,
    });

    expect(errors).toHaveLength(0);
    expect(dto.order).toBeUndefined();
  });

  it.each([
    [
      'a title that is only spaces',
      { title: '   ', content: 'Welcome', courseId: 3 },
      'title',
    ],
    [
      'content that is only spaces',
      { title: 'Introduction', content: '   ', courseId: 3 },
      'content',
    ],
    [
      'content longer than 10000 characters',
      { title: 'Introduction', content: 'a'.repeat(10001), courseId: 3 },
      'content',
    ],
    [
      'a missing courseId',
      { title: 'Introduction', content: 'Welcome' },
      'courseId',
    ],
    [
      'a courseId below 1',
      { title: 'Introduction', content: 'Welcome', courseId: 0 },
      'courseId',
    ],
    [
      'a non-integer courseId',
      { title: 'Introduction', content: 'Welcome', courseId: 1.5 },
      'courseId',
    ],
    [
      'a negative order',
      { title: 'Introduction', content: 'Welcome', courseId: 3, order: -1 },
      'order',
    ],
    [
      'an order above 10000',
      { title: 'Introduction', content: 'Welcome', courseId: 3, order: 10001 },
      'order',
    ],
  ])('rejects %s', async (_label, body, property) => {
    const { errors } = await parseCreate(body);

    expect(errors.map((error) => error.property)).toContain(property);
  });
});

describe('UpdateLessonDto', () => {
  it('accepts an empty update and reordering only', async () => {
    const empty = await parseUpdate({});
    const reordered = await parseUpdate({ order: '2' });

    expect(empty.errors).toHaveLength(0);
    expect(reordered.errors).toHaveLength(0);
    expect(reordered.dto.order).toBe(2);
  });

  it.each([
    ['a title blanked out with spaces', { title: '   ' }, 'title'],
    ['content blanked out with spaces', { content: '   ' }, 'content'],
    ['a negative order', { order: -1 }, 'order'],
    ['an order above 10000', { order: 10001 }, 'order'],
    ['a non-integer order', { order: 0.5 }, 'order'],
  ])('rejects %s', async (_label, body, property) => {
    const { errors } = await parseUpdate(body);

    expect(errors.map((error) => error.property)).toContain(property);
  });
});
