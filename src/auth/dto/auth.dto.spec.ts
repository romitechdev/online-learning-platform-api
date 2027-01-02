import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LoginDto } from './login.dto';
import { SignupDto } from './signup.dto';
import { UpdateProfileDto } from './update-profile.dto';

async function parseSignup(body: Record<string, unknown>) {
  const dto = plainToInstance(SignupDto, body);
  const errors = await validate(dto);
  return { dto, errors };
}

async function parseLogin(body: Record<string, unknown>) {
  const dto = plainToInstance(LoginDto, body);
  const errors = await validate(dto);
  return { dto, errors };
}

describe('SignupDto', () => {
  it('normalizes email and trims the name', async () => {
    const { dto, errors } = await parseSignup({
      email: '  User@Example.COM ',
      password: 'secret123',
      name: '  Romi  ',
    });

    expect(errors).toHaveLength(0);
    expect(dto.email).toBe('user@example.com');
    expect(dto.name).toBe('Romi');
  });

  it.each([
    [
      'an invalid email',
      { email: 'bukan-email', password: 'secret123', name: 'Romi' },
      'email',
    ],
    [
      'a password shorter than 6 characters',
      { email: 'user@example.com', password: '12345', name: 'Romi' },
      'password',
    ],
    [
      'a password longer than bcrypt uses (72 chars)',
      { email: 'user@example.com', password: 'a'.repeat(73), name: 'Romi' },
      'password',
    ],
    [
      'a name that is only spaces',
      { email: 'user@example.com', password: 'secret123', name: '   ' },
      'name',
    ],
    [
      'a name longer than 100 characters',
      {
        email: 'user@example.com',
        password: 'secret123',
        name: 'a'.repeat(101),
      },
      'name',
    ],
  ])('rejects %s', async (_label, body, property) => {
    const { errors } = await parseSignup(body);

    expect(errors.map((error) => error.property)).toContain(property);
  });
});

describe('LoginDto', () => {
  it('normalizes the email the same way signup does', async () => {
    const { dto, errors } = await parseLogin({
      email: ' User@Example.com ',
      password: 'secret123',
    });

    expect(errors).toHaveLength(0);
    expect(dto.email).toBe('user@example.com');
  });

  it.each([
    ['an invalid email', { email: 'bukan-email', password: 'x' }, 'email'],
    ['an empty password', { email: 'user@example.com', password: '' }, 'password'],
  ])('rejects %s', async (_label, body, property) => {
    const { errors } = await parseLogin(body);

    expect(errors.map((error) => error.property)).toContain(property);
  });
});

describe('UpdateProfileDto', () => {
  it('trims the new display name', async () => {
    const dto = plainToInstance(UpdateProfileDto, { name: '  Romi Baru  ' });
    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
    expect(dto.name).toBe('Romi Baru');
  });

  it.each([
    ['a name that is only spaces', { name: '   ' }],
    ['a name longer than 100 characters', { name: 'a'.repeat(101) }],
    ['a missing name', {}],
  ])('rejects %s', async (_label, body) => {
    const dto = plainToInstance(UpdateProfileDto, body);
    const errors = await validate(dto);

    expect(errors.map((error) => error.property)).toContain('name');
  });
});
