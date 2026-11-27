export type MediaStoragePort = {
  presignPut(input: { key: string; contentType: string; expiresInSeconds: number }): Promise<{ uploadUrl: string }>;
  publicUrl(key: string): string;
};
