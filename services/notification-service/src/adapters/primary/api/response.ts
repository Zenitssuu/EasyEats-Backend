export type SuccessEnvelope<T> = { status: 'Success'; data: T };

export const ok = <T>(data: T): SuccessEnvelope<T> => ({ status: 'Success', data });
