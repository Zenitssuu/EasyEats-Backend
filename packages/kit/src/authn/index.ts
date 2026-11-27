import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';

/** The identity the API derives from a verified bearer token. `subject` is the IdP `sub` claim. */
export type VerifiedPrincipal = {
  subject: string;
  email?: string;
  name?: string;
};

export class InvalidTokenError extends Error {
  constructor(reason: string) {
    super(`invalid token: ${reason}`);
    this.name = 'InvalidTokenError';
  }
}

export type JwtVerifierOptions = {
  jwksUrl: string;
  issuer: string;
  audience: string;
};

/**
 * Verifies RS256/ES256 tokens against the IdP's JWKS (Auth0 or Cognito). The JWKS set is cached by jose.
 * Services never trust a `sub` from a request body; they only read it from a token verified here.
 */
export const createJwtVerifier = ({ jwksUrl, issuer, audience }: JwtVerifierOptions) => {
  const jwks = createRemoteJWKSet(new URL(jwksUrl));

  return async (token: string): Promise<VerifiedPrincipal> => {
    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(token, jwks, { issuer, audience }));
    } catch (err) {
      throw new InvalidTokenError(err instanceof Error ? err.message : 'verification failed');
    }
    if (!payload.sub) throw new InvalidTokenError('missing sub claim');

    return {
      subject: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      name: typeof payload.name === 'string' ? payload.name : undefined,
    };
  };
};
