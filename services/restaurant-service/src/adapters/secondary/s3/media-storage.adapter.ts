import { PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { MediaStoragePort } from '../../../core/ports/outbound/media-storage.port';

export const s3MediaStorage = ({
  client,
  bucket,
  publicBaseUrl,
}: {
  client: S3Client;
  bucket: string;
  publicBaseUrl: string;
}): MediaStoragePort => ({
  presignPut: async ({ key, contentType, expiresInSeconds }) => {
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType,
    });
    const uploadUrl = await getSignedUrl(client, command, { expiresIn: expiresInSeconds });
    return { uploadUrl };
  },

  publicUrl: (key) => `${publicBaseUrl.replace(/\/$/, '')}/${key}`,
});
