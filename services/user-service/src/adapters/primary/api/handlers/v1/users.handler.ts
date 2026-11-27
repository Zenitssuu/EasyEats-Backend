import { Elysia } from 'elysia';
import type { UsersServicePort } from '../../../../../core/ports/inbound/users.port';
import type { Authenticator } from '../../auth';
import { ok, userDto } from '../../response';
import { GrantRoleBody, UpdateProfileBody } from './users.request';

export const usersHandler = ({ users, authenticate }: { users: UsersServicePort; authenticate: Authenticator }) => {
  const me = new Elysia({ prefix: '/api/v1/users' })
    .derive(async ({ request }) => {
      const principal = await authenticate(request.headers.get('authorization') ?? undefined);
      return { principal };
    })
    .post('/me/sync', async ({ principal }) => {
      const result = await users.syncFromToken({
        subject: principal.subject,
        ...(principal.email !== undefined ? { email: principal.email } : {}),
        ...(principal.name !== undefined ? { name: principal.name } : {}),
      });
      return ok({ user: userDto(result.user), created: result.created });
    })
    .get('/me', async ({ principal }) => {
      const user = await users.getMe(principal.subject);
      return ok(userDto(user));
    })
    .patch(
      '/me',
      async ({ principal, body }) => {
        const user = await users.updateProfile(principal.subject, body);
        return ok(userDto(user));
      },
      { body: UpdateProfileBody }
    );

  const admin = new Elysia({ prefix: '/api/v1/admin/users' })
    .derive(async ({ request }) => {
      const principal = await authenticate(request.headers.get('authorization') ?? undefined);
      return { principal };
    })
    .post(
      '/:id/roles',
      async ({ principal, params, body }) => {
        const user = await users.grantRole(principal.subject, params.id, body.role);
        return ok(userDto(user));
      },
      { body: GrantRoleBody }
    );

  return new Elysia().use(me).use(admin);
};
