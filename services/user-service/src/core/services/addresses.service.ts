import {
  AddressDraft,
  MAX_ADDRESSES_PER_USER,
  applyAddressPatch,
  newAddress,
  type AddressPatch,
} from '../domains/address.domain';
import { NotFoundError, ValidationError } from '../domains/errors';
import { assertActive } from '../domains/user.domain';
import type { AddressesServicePort } from '../ports/inbound/addresses.port';
import type { AddressesRepositoryPort } from '../ports/outbound/addresses.repository.port';
import type { ClockPort } from '../ports/outbound/clock.port';
import type { IdPort } from '../ports/outbound/id.port';
import type { LoggerPort } from '../ports/outbound/logger.port';
import type { TransactionPort } from '../ports/outbound/transaction.port';
import type { UsersRepositoryPort } from '../ports/outbound/users.repository.port';
import { withSpan } from './with-span';

export const addressesService = ({
  logger,
  users,
  addresses,
  tx,
  clock,
  ids,
}: {
  logger: LoggerPort;
  users: UsersRepositoryPort;
  addresses: AddressesRepositoryPort;
  tx: TransactionPort;
  clock: ClockPort;
  ids: IdPort;
}): AddressesServicePort => {
  const log = logger.child({ service: 'addresses' });

  const requireUser = async (subject: string) => {
    const user = await users.findBySubject(subject);
    if (!user) throw new NotFoundError('user');
    assertActive(user);
    return user;
  };

  return {
    list: (subject) =>
      withSpan('addresses.list', { 'user.subject': subject }, async () => {
        const user = await requireUser(subject);
        return addresses.listByUser(user.id);
      }),

    add: (subject, draftInput) =>
      withSpan('addresses.add', { 'user.subject': subject }, async () =>
        tx.run(async () => {
          const user = await requireUser(subject);
          const draft = AddressDraft.parse(draftInput);
          const count = await addresses.countByUser(user.id);
          if (count >= MAX_ADDRESSES_PER_USER) {
            throw new ValidationError(`at most ${MAX_ADDRESSES_PER_USER} addresses allowed`);
          }

          const isFirst = count === 0;
          const isDefault = isFirst || draft.isDefault === true;
          if (isDefault && !isFirst) await addresses.clearDefault(user.id);

          const address = newAddress({
            id: ids.newId(),
            userId: user.id,
            draft,
            isDefault,
            now: clock.now(),
          });
          const created = await addresses.insert(address);
          log.info('address created', { userId: user.id, addressId: created.id });
          return created;
        })
      ),

    update: (subject, addressId, patch: AddressPatch) =>
      withSpan('addresses.update', { 'user.subject': subject, 'address.id': addressId }, async () =>
        tx.run(async () => {
          const user = await requireUser(subject);
          const existing = await addresses.findById(user.id, addressId);
          if (!existing) throw new NotFoundError('address');

          const next = applyAddressPatch(existing, patch, clock.now());
          if (next.isDefault && !existing.isDefault) {
            await addresses.clearDefault(user.id, addressId);
          }
          return addresses.update(next);
        })
      ),

    remove: (subject, addressId) =>
      withSpan('addresses.remove', { 'user.subject': subject, 'address.id': addressId }, async () =>
        tx.run(async () => {
          const user = await requireUser(subject);
          const existing = await addresses.findById(user.id, addressId);
          if (!existing) throw new NotFoundError('address');

          await addresses.delete(user.id, addressId);

          if (existing.isDefault) {
            const remaining = await addresses.listByUser(user.id);
            const promote = remaining[0];
            if (promote) {
              await addresses.update({ ...promote, isDefault: true, updatedAt: clock.now() });
            }
          }
        })
      ),

    setDefault: (subject, addressId) =>
      withSpan('addresses.setDefault', { 'user.subject': subject, 'address.id': addressId }, async () =>
        tx.run(async () => {
          const user = await requireUser(subject);
          const existing = await addresses.findById(user.id, addressId);
          if (!existing) throw new NotFoundError('address');
          if (existing.isDefault) return existing;

          await addresses.clearDefault(user.id, addressId);
          return addresses.update({ ...existing, isDefault: true, updatedAt: clock.now() });
        })
      ),
  };
};
