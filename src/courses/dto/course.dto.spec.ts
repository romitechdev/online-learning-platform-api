import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateCourseDto } from './create-course.dto';
import { UpdateCourseDto } from './update-course.dto';

async function parseCreate(body: Record<string, unknown>) {
  const dto = plainToInstance(CreateCourseDto, body);
  const errors = await validate(dto);
  return { dto, errors };
}

async function parseUpdate(body: Record<string, unknown>) {
  const dto = plainToInstance(UpdateCourseDto, body);
  const errors = await validate(dto);
  return { dto, errors };
}

describe('CreateCourseDto', () => {
  it('trims the title and description', async () => {
    const { dto, errors } = await parseCreate({
      title: '  NestJS Basics  ',
      description: '  Intro course  ',
    });

    expect(errors).toHaveLength(0);
    expect(dto.title).toBe('NestJS Basics');
    expect(dto.description).toBe('Intro course');
  });

  it('accepts a course without a description', async () => {
    const { dto, errors } = await parseCreate({ title: 'NestJS Basics' });

    expect(errors).toHaveLength(0);
    expect(dto.description).toBeUndefined();
  });

  it.each([
    ['a missing title', {}, 'title'],
    ['a title that is only spaces', { title: '   ' }, 'title'],
    ['a title longer than 200 characters', { title: 'a'.repeat(201) }, 'title'],
    [
      'a description longer than 2000 characters',
      { title: 'NestJS Basics', description: 'a'.repeat(2001) },
      'description',
    ],
    ['a non-string title', { title: 42 }, 'title'],
  ])('rejects %s', async (_label, body, property) => {
    const { errors } = await parseCreate(body);

    expect(errors.map((error) => error.property)).toContain(property);
  });
});

describe('UpdateCourseDto', () => {
  it('accepts an empty update and a partial update', async () => {
    const empty = await parseUpdate({});
    const partial = await parseUpdate({ description: '  New description  ' });

    expect(empty.errors).toHaveLength(0);
    expect(partial.errors).toHaveLength(0);
    expect(partial.dto.description).toBe('New description');
  });

  it.each([
    ['a title blanked out with spaces', { title: '   ' }, 'title'],
    ['a title longer than 200 characters', { title: 'a'.repeat(201) }, 'title'],
    [
      'a description longer than 2000 characters',
      { description: 'a'.repeat(2001) },
      'description',
    ],
  ])('rejects %s', async (_label, body, property) => {
    const { errors } = await parseUpdate(body);

    expect(errors.map((error) => error.property)).toContain(property);
  });
});
