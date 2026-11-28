import { Elysia } from 'elysia';
import type { AddressesServicePort } from '../../../../../core/ports/inbound/addresses.port';
import type { Authenticator } from '../../auth';
import { addressDto, ok } from '../../response';
import { CreateAddressBody, UpdateAddressBody } from './addresses.request';

export const addressesHandler = ({
  addresses,
  authenticate,
}: {
  addresses: AddressesServicePort;
  authenticate: Authenticator;
}) =>
  new Elysia({ prefix: '/api/v1/users/me/addresses' })
    .derive(async ({ request }) => {
      const principal = await authenticate(request.headers.get('authorization') ?? undefined);
      return { principal };
    })
    .get('/', async ({ principal }) => {
      const list = await addresses.list(principal.subject);
      return ok(list.map(addressDto));
    })
    .post(
      '/',
      async ({ principal, body }) => {
        const created = await addresses.add(principal.subject, body);
        return ok(addressDto(created));
      },
      { body: CreateAddressBody }
    )
    .patch(
      '/:id',
      async ({ principal, params, body }) => {
        const updated = await addresses.update(principal.subject, params.id, body);
        return ok(addressDto(updated));
      },
      { body: UpdateAddressBody }
    )
    .delete('/:id', async ({ principal, params }) => {
      await addresses.remove(principal.subject, params.id);
      return ok({ deleted: true });
    })
    .post('/:id/default', async ({ principal, params }) => {
      const updated = await addresses.setDefault(principal.subject, params.id);
      return ok(addressDto(updated));
    });
