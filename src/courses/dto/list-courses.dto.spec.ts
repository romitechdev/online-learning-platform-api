import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListCoursesDto } from './list-courses.dto';

async function parse(query: Record<string, unknown>) {
  const dto = plainToInstance(ListCoursesDto, query);
  const errors = await validate(dto);
  return { dto, errors };
}

describe('ListCoursesDto', () => {
  it('applies pagination and sort defaults when no query is given', async () => {
    const { dto, errors } = await parse({});

    expect(errors).toHaveLength(0);
    expect(dto.page).toBe(1);
    expect(dto.limit).toBe(20);
    expect(dto.sort).toBe('newest');
  });

  it('converts numeric query strings and trims the search term', async () => {
    const { dto, errors } = await parse({
      page: '2',
      limit: '10',
      authorId: '7',
      search: '  nest  ',
      sort: 'title',
    });

    expect(errors).toHaveLength(0);
    expect(dto).toMatchObject({
      page: 2,
      limit: 10,
      authorId: 7,
      search: 'nest',
      sort: 'title',
    });
  });

  it.each([
    ['true', true],
    ['false', false],
  ])('parses hasLessons=%s as a boolean', async (raw, parsed) => {
    const { dto, errors } = await parse({ hasLessons: raw });

    expect(errors).toHaveLength(0);
    expect(dto.hasLessons).toBe(parsed);
  });

  it('accepts sort=title-desc', async () => {
    const { dto, errors } = await parse({ sort: 'title-desc' });

    expect(errors).toHaveLength(0);
    expect(dto.sort).toBe('title-desc');
  });

  it.each([
    ['page below 1', { page: '0' }, 'page'],
    ['limit above the maximum', { limit: '101' }, 'limit'],
    ['non-integer authorId', { authorId: '1.5' }, 'authorId'],
    ['unknown sort option', { sort: 'random' }, 'sort'],
    ['non-boolean hasLessons', { hasLessons: 'yes' }, 'hasLessons'],
    ['search term that is too long', { search: 'a'.repeat(201) }, 'search'],
  ])('rejects %s', async (_label, query, property) => {
    const { errors } = await parse(query);

    expect(errors.map((error) => error.property)).toContain(property);
  });
});
