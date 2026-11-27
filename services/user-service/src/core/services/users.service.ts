import { ForbiddenError, NotFoundError, ValidationError } from '../domains/errors';
import {
  assertActive,
  grantRole,
  hasRole,
  newUser,
  refreshFromToken,
  applyProfilePatch,
  UserEvents,
  type Role,
  type User,
} from '../domains/user.domain';
import type { UsersServicePort } from '../ports/inbound/users.port';
import type { ClockPort } from '../ports/outbound/clock.port';
import type { IdPort } from '../ports/outbound/id.port';
import type { LoggerPort } from '../ports/outbound/logger.port';
import type { OutboxRepositoryPort } from '../ports/outbound/outbox.repository.port';
import type { TransactionPort } from '../ports/outbound/transaction.port';
import type { UsersRepositoryPort } from '../ports/outbound/users.repository.port';
import { withSpan } from './with-span';

export const usersService = ({
  logger,
  users,
  tx,
  outbox,
  clock,
  ids,
}: {
  logger: LoggerPort;
  users: UsersRepositoryPort;
  tx: TransactionPort;
  outbox: OutboxRepositoryPort;
  clock: ClockPort;
  ids: IdPort;
}): UsersServicePort => {
  const log = logger.child({ service: 'users' });

  const requireBySubject = async (subject: string): Promise<User> => {
    const user = await users.findBySubject(subject);
    if (!user) throw new NotFoundError('user');
    assertActive(user);
    return user;
  };

  return {
    syncFromToken: (input) =>
      withSpan('users.syncFromToken', { 'user.subject': input.subject }, async () =>
        tx.run(async () => {
          const existing = await users.findBySubject(input.subject);
          const now = clock.now();

          if (!existing) {
            if (!input.email) throw new ValidationError('email is required to register a user');
            const user = newUser({
              id: ids.newId(),
              subject: input.subject,
              email: input.email,
              fullName: input.name ?? null,
              now,
            });
            await users.insert(user);
            await outbox.append({
              id: ids.newId(),
              aggregateType: 'user',
              aggregateId: user.id,
              eventType: UserEvents.registered,
              payload: { userId: user.id, email: user.email, fullName: user.fullName },
              occurredAt: now,
            });
            log.info('user registered', { userId: user.id });
            return { user, created: true };
          }

          assertActive(existing);
          const refreshed = refreshFromToken(
            existing,
            {
              ...(input.email !== undefined ? { email: input.email } : {}),
              ...(input.name !== undefined ? { fullName: input.name } : {}),
            },
            now
          );
          if (refreshed === existing) return { user: existing, created: false };
          const updated = await users.update(refreshed);
          return { user: updated, created: false };
        })
      ),

    getMe: (subject) => withSpan('users.getMe', { 'user.subject': subject }, async () => requireBySubject(subject)),

    updateProfile: (subject, patch) =>
      withSpan('users.updateProfile', { 'user.subject': subject }, async () => {
        const user = await requireBySubject(subject);
        const next = applyProfilePatch(user, patch, clock.now());
        if (next === user) return user;
        return users.update(next);
      }),

    grantRole: (callerSubject, targetUserId, role: Role) =>
      withSpan('users.grantRole', { 'user.subject': callerSubject, 'user.target': targetUserId }, async () => {
        const caller = await requireBySubject(callerSubject);
        if (!hasRole(caller, 'ADMIN')) throw new ForbiddenError('admin role required');

        const target = await users.findById(targetUserId);
        if (!target) throw new NotFoundError('user');

        const next = grantRole(target, role, clock.now());
        if (next === target) return target;
        return users.update(next);
      }),
  };
};
