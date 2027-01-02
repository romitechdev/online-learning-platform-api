# ScholarNest API

REST API backend for a simple online learning platform, built with **NestJS**, **TypeScript**, **PostgreSQL**, and **Prisma ORM**.

---

## Table of Contents

- [About](#about)
- [Tech Stack](#tech-stack)
- [Architecture & Design Pattern](#architecture--design-pattern)
- [Project Structure](#project-structure)
- [Entity Relationships](#entity-relationships)
- [Authentication (JWT)](#authentication-jwt)
- [Setup & Running](#setup--running)
- [API Documentation](#api-documentation)
- [Error Responses](#error-responses)
- [E2E Testing](#e2e-testing)

---

## About

ScholarNest API provides endpoints for managing **Courses** and **Lessons** with a parent-child relationship. Each course is owned by the user who created it, and only the owner can modify or delete it.

Key features:

- User registration & login with password encryption (bcrypt)
- JWT issuance & validation for authentication
- Full CRUD for Course and Lesson
- JWT Guard-protected routes
- Automatic input validation via `class-validator`
- E2E tests for authentication flow

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | NestJS 11 + TypeScript |
| Database | PostgreSQL |
| ORM | Prisma 7 |
| Auth | JWT (passport-jwt) + bcrypt |
| Validation | class-validator, class-transformer |
| Testing | Jest + Supertest |

---

## Architecture & Design Pattern

### Pattern Used: Modular Architecture with Layered (Controller–Service–Repository) Pattern

This project uses NestJS's built-in **Modular Architecture**, where each business domain is grouped into its own independent module. Inside each module, a **Layered Pattern** is applied with three distinct responsibility layers:

```
Controller  →  receives HTTP requests, delegates to Service
Service     →  contains all business logic
Repository  →  database access (implemented via PrismaService)
```

### Why This Pattern?

**1. Strict Separation of Concerns**

Each layer has a single responsibility. The controller doesn't know how the database works; the service doesn't know the HTTP response format. This ensures changes in one layer don't cascade to others.

Example: when `CoursesController` receives `PATCH /courses/:id`, it doesn't perform ownership validation — that's entirely `CoursesService.update()`'s responsibility:

```typescript
// courses.service.ts
async update(id: number, dto: UpdateCourseDto, requesterId: number) {
  const course = await this.prisma.course.findUnique({ where: { id } });
  if (!course) throw new NotFoundException('Course not found');

  // business rule: only author can edit
  if (course.authorId !== requesterId) {
    throw new ForbiddenException('You do not have permission to edit this course');
  }

  return this.prisma.course.update({ where: { id }, data: dto });
}
```

**2. Built-in Dependency Injection (DI)**

NestJS's IoC Container manages all dependencies' lifecycles automatically. Services, Strategies, and Guards don't need manual instantiation — just declare them in the module's `providers`. This makes unit testing easier since dependencies can be easily mocked.

**3. Horizontal Scalability Across Modules**

Adding new features only requires creating a new module without touching existing ones. `AppModule` simply imports the new module:

```typescript
// app.module.ts
@Module({
  imports: [PrismaModule, AuthModule, CoursesModule, LessonsModule],
})
export class AppModule {}
```

**4. Consistent and Easy-to-Understand Conventions**

NestJS's strong opinions mean any developer familiar with the framework can immediately understand the project structure. File naming conventions (`*.controller.ts`, `*.service.ts`, `*.module.ts`, `*.dto.ts`) make codebase navigation predictable.

**5. Ideal for REST API Projects**

Modular + Layered pattern works great for REST APIs with multiple domains (users, courses, lessons, etc.) since each domain is isolated yet communicates through inter-module injection.

---

## Project Structure

```
src/
├── app.module.ts           # Root module — imports all domain modules
├── main.ts                 # Entry point — global config (ValidationPipe, port)
│
├── prisma/                 # Database layer
│   ├── prisma.module.ts
│   └── prisma.service.ts   # PrismaClient wrapper (global, injectable)
│
├── auth/                   # Authentication module
│   ├── auth.module.ts
│   ├── auth.controller.ts  # POST /auth/signup, POST /auth/login
│   ├── auth.service.ts     # Signup, login, token signing logic
│   ├── jwt.strategy.ts     # Passport JWT Strategy — token validation
│   ├── jwt-auth.guard.ts   # Guard — protects routes requiring auth
│   └── dto/
│       ├── signup.dto.ts
│       └── login.dto.ts
│
├── courses/                # Courses module
│   ├── courses.module.ts
│   ├── courses.controller.ts
│   ├── courses.service.ts
│   └── dto/
│       ├── create-course.dto.ts
│       └── update-course.dto.ts
│
└── lessons/                # Lessons module
    ├── lessons.module.ts
    ├── lessons.controller.ts
    ├── lessons.service.ts
    └── dto/
        ├── create-lesson.dto.ts
        └── update-lesson.dto.ts

test/
└── app.e2e-spec.ts         # E2E test — JWT authentication flow

prisma/
├── schema.prisma           # Database model definitions
└── migrations/             # Database migration history
```

---

## Entity Relationships

```
User ──< Course ──< Lesson
```

- One `User` can have many `Course` (one-to-many)
- One `Course` can have many `Lesson` (one-to-many)
- Deleting a `User` cascades to all their `Course` (`onDelete: Cascade`)
- Deleting a `Course` cascades to all `Lesson` within it (`onDelete: Cascade`)

---

## Authentication (JWT)

Authentication uses **JSON Web Tokens (JWT)** via `@nestjs/passport` and `passport-jwt`.

**Authentication flow:**

1. User calls `POST /auth/signup` or `POST /auth/login`
2. Server verifies credentials and issues a JWT containing `{ sub: userId, email }`
3. User includes the token in every protected request: `Authorization: Bearer <token>`
4. `JwtAuthGuard` calls `JwtStrategy.validate()` to verify the token
5. If valid, payload is injected into `req.user` and the request proceeds
6. If invalid or missing, server returns `401 Unauthorized`

**Public routes** (no authentication required):
- `POST /auth/signup`
- `POST /auth/login`
- `GET /courses`
- `GET /courses/:id`
- `GET /lessons/course/:courseId`
- `GET /lessons/:id`

All **Create, Update, and Delete** routes require a valid JWT token.

A failed login always returns `401` with `Invalid credentials`, whether
the email is unknown or the password is wrong, so the response does not
reveal which accounts exist.

---

## Setup & Running

### Prerequisites

- Node.js >= 18
- PostgreSQL (local or remote)

### Installation Steps

**1. Clone the repository and install dependencies**

```bash
git clone <repository-url>
cd scholarnest-api
npm install
```

**2. Configure environment**

```bash
cp .env.example .env
```

Edit `.env` with your local database configuration:

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/scholarnest"
JWT_SECRET="replace-with-a-strong-secret"
JWT_EXPIRES_IN="7d"
PORT=3000
```

**3. Run database migrations**

```bash
npx prisma migrate dev
```

**4. Start the server**

```bash
# Development (hot-reload)
npm run start:dev

# Production
npm run start:prod
```

Server runs at `http://localhost:3000`

---

## API Documentation

Ready-to-send examples for every endpoint live in [`requests.http`](requests.http) — open it with the REST Client extension (VS Code) or the built-in HTTP Client (IntelliJ), set `@baseUrl`/`@token` at the top, and send each request from the editor.

### Endpoint Summary

#### Auth

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/signup` | — | Register a new account, returns JWT |
| POST | `/auth/login` | — | Login, returns JWT |
| GET | `/auth/me` | ✅ JWT | Get the logged-in user's profile (no password) |
| PATCH | `/auth/me` | ✅ JWT | Update the logged-in user's display name |

**Signup request example:**
```json
POST /auth/signup
{
  "email": "user@example.com",
  "name": "Full Name",
  "password": "Password123"
}
```

**Response:**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Current profile example:**
```http
GET /auth/me
Authorization: Bearer <accessToken>
```

```json
{
  "id": 1,
  "email": "user@example.com",
  "name": "Full Name",
  "createdAt": "2026-12-01T00:00:00.000Z"
}
```

**Update display name example** (only `name` is editable; email is the
login identity, so it is not accepted here):

```http
PATCH /auth/me
Authorization: Bearer <token>
Content-Type: application/json

{ "name": "New Display Name" }
```

Returns the updated profile in the same shape as `GET /auth/me`.

---

#### Courses

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/courses` | — | List courses (paginated, searchable, sortable) |
| GET | `/courses/mine` | ✅ JWT | List courses owned by the signed-in user (paginated, searchable, sortable; newest first by default) |
| GET | `/courses/:id` | — | Get course details including lessons |
| POST | `/courses` | ✅ JWT | Create a new course |
| PATCH | `/courses/:id` | ✅ JWT | Update course (owner only) |
| DELETE | `/courses/:id` | ✅ JWT | Delete course (owner only) |

**List courses query parameters:**

| Parameter | Default | Description |
|-----------|---------|-------------|
| `page` | `1` | Page number (minimum `1`) |
| `limit` | `20` | Items per page (maximum `100`) |
| `search` | — | Case-insensitive search in title, description, or author name (max 200 characters) |
| `authorId` | — | Only courses created by this author |
| `hasLessons` | — | `true` for courses that already have lessons, `false` for empty drafts |
| `sort` | `newest` | `newest`, `oldest`, `title` (A–Z), or `title-desc` (Z–A) |

```http
GET /courses?page=1&limit=10&search=nest&authorId=7&hasLessons=true&sort=title
```

**Create course request example:**
```json
POST /courses
Authorization: Bearer <token>

{
  "title": "Learn NestJS from Scratch",
  "description": "Complete guide to building a REST API"
}
```

---

#### Lessons

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/lessons/course/:courseId` | — | List lessons in a course (paginated, searchable) |
| GET | `/lessons/:id` | — | Get a single lesson details |
| GET | `/lessons/:id/next` | — | Get the next lesson in the same course (`null` when this is the last one) |
| POST | `/lessons` | ✅ JWT | Add a lesson to a course |
| PATCH | `/lessons/:id` | ✅ JWT | Update a lesson |
| DELETE | `/lessons/:id` | ✅ JWT | Delete a lesson |

**List lessons query parameters:**

| Parameter | Default | Description |
|-----------|---------|-------------|
| `page` | `1` | Page number (minimum `1`) |
| `limit` | `50` | Items per page (maximum `100`) |
| `search` | — | Case-insensitive title/content search within the course (max 200 characters) |
| `sort` | `order` | `order` (curriculum order), `newest`, `oldest`, `title` (A–Z), or `title-desc` (Z–A) |

```http
GET /lessons/course/1?page=1&limit=10&search=intro
```

**Create lesson request example:**
```json
POST /lessons
Authorization: Bearer <token>

{
  "title": "Introduction to NestJS",
  "content": "NestJS is a Node.js framework based on TypeScript...",
  "order": 1,
  "courseId": 1
}
```

`order` is optional: when omitted, the new lesson is appended after the
course's current last lesson (the first lesson starts at `0`).

`GET /lessons/:id/next` follows the curriculum `order` (id breaks
ties), so a client can offer a "next lesson" button without loading
the whole course. It returns `null` for the last lesson and `404`
when the lesson itself does not exist.

Updating a lesson requires at least one of `title`, `content`, or
`order`; an empty `PATCH /lessons/:id` body is rejected with `400`
instead of silently succeeding (same rule as `PATCH /courses/:id`).

---

#### Health

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/health` | — | Service status, timestamp, uptime in seconds, environment, and Node version |

```json
{
  "status": "ok",
  "service": "scholarnest-api",
  "timestamp": "2026-12-21T14:19:33.000Z",
  "uptimeSeconds": 3600,
  "environment": "development",
  "nodeVersion": "v22.0.0"
}
```

---

## Error Responses

Errors use NestJS's default JSON shape. `message` is a string for most
errors, and an array of strings for validation failures:

```json
{
  "statusCode": 404,
  "message": "Course not found",
  "error": "Not Found"
}
```

```json
{
  "statusCode": 400,
  "message": ["title should not be empty"],
  "error": "Bad Request"
}
```

| Status | When it happens | Example `message` |
|--------|-----------------|-------------------|
| `400 Bad Request` | DTO validation fails (missing/invalid/unknown fields), a lesson references a course that does not exist, or a `PATCH /courses/:id` body contains no field to update | `Course with id 99 does not exist` |
| `401 Unauthorized` | Missing/invalid/expired JWT, wrong login credentials, or a token whose payload is malformed | `Invalid credentials` |
| `403 Forbidden` | Editing or deleting a course/lesson you do not own, or adding a lesson to someone else's course | `You do not have permission to edit this course` |
| `404 Not Found` | The requested course or lesson id does not exist | `Lesson not found` |
| `409 Conflict` | Signing up with an email that is already registered | `An account with that email already exists` |

Login failures always return the same `Invalid credentials` message,
whether the email is unknown or the password is wrong, so the response
does not reveal which accounts exist.

---

## E2E Testing

E2E tests cover the full JWT authentication flow, from registration and login through token usage and rejection without a token.

**Test scenarios (`test/app.e2e-spec.ts`):**

| # | Scenario | Expected |
|---|----------|----------|
| 1 | Register a new account | `201` + `accessToken` in response |
| 2 | Login with correct credentials | `200` + `accessToken` |
| 3 | Login with wrong password | `401 Unauthorized` |
| 4 | Access protected route with valid token | `201` — success |
| 5 | Access protected route without token | `401 Unauthorized` |
| 6 | Access public route without token | `200` — success |

**Run E2E tests:**

```bash
npm run test:e2e
```

> **Note:** E2E tests use the same database as `.env`. Ensure the database is running before executing tests.

<!-- last-updated -->
_Last updated: 2026-12-30_

