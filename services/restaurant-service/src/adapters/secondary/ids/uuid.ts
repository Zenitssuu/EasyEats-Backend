import { uuidv7 } from '@easyeats/kit/ids';
import type { IdPort } from '../../../core/ports/outbound/id.port';

export const uuidIdPort = (): IdPort => ({
  newId: () => uuidv7(),
});
