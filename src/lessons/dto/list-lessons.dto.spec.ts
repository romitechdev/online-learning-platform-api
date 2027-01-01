import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListLessonsDto } from './list-lessons.dto';

async function parse(query: Record<string, unknown>) {
  const dto = plainToInstance(ListLessonsDto, query);
  const errors = await validate(dto);
  return { dto, errors };
}

describe('ListLessonsDto', () => {
  it('applies pagination defaults when no query is given', async () => {
    const { dto, errors } = await parse({});

    expect(errors).toHaveLength(0);
    expect(dto.page).toBe(1);
    expect(dto.limit).toBe(50);
    expect(dto.sort).toBe('order');
  });

  it('converts numeric query strings to numbers', async () => {
    const { dto, errors } = await parse({ page: '3', limit: '10' });

    expect(errors).toHaveLength(0);
    expect(dto).toMatchObject({ page: 3, limit: 10 });
  });

  it.each([
    ['page below 1', { page: '0' }, 'page'],
    ['limit below 1', { limit: '0' }, 'limit'],
    ['limit above the maximum', { limit: '101' }, 'limit'],
    ['non-integer page', { page: '1.5' }, 'page'],
    ['non-numeric limit', { limit: 'abc' }, 'limit'],
    ['unknown sort', { sort: 'random' }, 'sort'],
    [
      'search longer than 200 characters',
      { search: 'a'.repeat(201) },
      'search',
    ],
  ])('rejects %s', async (_label, query, property) => {
    const { errors } = await parse(query);

    expect(errors.map((error) => error.property)).toContain(property);
  });
  it.each(['order', 'newest', 'oldest', 'title', 'title-desc'])(
    'accepts sort=%s',
    async (sort) => {
      const { dto, errors } = await parse({ sort });

      expect(errors).toHaveLength(0);
      expect(dto.sort).toBe(sort);
    },
  );

  it('trims the search term', async () => {
    const { dto, errors } = await parse({ search: '  intro  ' });

    expect(errors).toHaveLength(0);
    expect(dto.search).toBe('intro');
  });
});
