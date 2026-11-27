import type { VerifiedPrincipal } from '@easyeats/kit/authn';

export class MissingTokenError extends Error {
  readonly code = 'UNAUTHENTICATED';

  constructor(message = 'missing or malformed Authorization header') {
    super(message);
    this.name = 'MissingTokenError';
  }
}

export type Authenticator = (authorization: string | undefined) => Promise<VerifiedPrincipal>;

export const createAuthenticator = (verify: (token: string) => Promise<VerifiedPrincipal>): Authenticator => {
  return async (authorization) => {
    if (!authorization) throw new MissingTokenError();
    const [scheme, token] = authorization.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) throw new MissingTokenError();
    return verify(token);
  };
};
