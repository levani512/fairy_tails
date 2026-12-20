import type { CollectionConfig } from 'payload';
import { createHash } from 'node:crypto';
import { ValidationError } from 'payload';
import { altFromFilename, kindFromMime } from '../media-fields';
import { validateIllustrationFile } from '../illustration-upload';

import { protectedAccess } from './access';
import { text, num, media, select } from './fields/common';

export const Media: CollectionConfig = {
  slug: 'media',
  access: protectedAccess,
  upload: {
    staticDir: 'media',
    pasteURL: false,
    mimeTypes: [
      'image/png',
      'image/jpeg',
      'image/webp',
      'video/mp4',
      'audio/mpeg',
      'audio/wav',
      'audio/x-wav',
      'audio/mp4',
    ],
    imageSizes: [
      { name: 'thumbnail', width: 480, height: 360, position: 'centre' },
    ],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
      admin: {
        components: { Field: '/src/components/MediaAltField#MediaAltField' },
      },
    },
    {
      ...select('kind', [
        'image',
        'video',
        'audio',
        'narration',
        'music',
        'effect',
      ]),
      admin: { hidden: true },
    },
    { name: 'hash', type: 'text', admin: { hidden: true } },
    {
      ...select('processing', ['ready', 'pending', 'error']),
      admin: { hidden: true },
    },
    { ...num('durationMs'), admin: { hidden: true } },
    { ...media('generatedPoster'), admin: { hidden: true } },
    { name: 'originalFilename', type: 'text', admin: { hidden: true } },
    { ...text('processingError'), admin: { hidden: true } },
    {
      name: 'mediaDetails',
      type: 'ui',
      admin: {
        components: { Field: '/src/components/MediaDetails#MediaDetails' },
      },
    },
  ],
  hooks: {
    beforeValidate: [
      async ({ data, req }) => {
        if (data && req.file) {
          if (req.headers.get('X-Story-Illustration') === '1') {
            try {
              await validateIllustrationFile(req.file.data, req.file.mimetype);
            } catch (error) {
              throw new ValidationError({
                collection: 'media',
                errors: [
                  {
                    path: 'file',
                    message:
                      error instanceof Error
                        ? error.message
                        : 'Invalid illustration dimensions.',
                  },
                ],
                req,
              });
            }
          }
          if (!data.alt?.trim()) data.alt = altFromFilename(req.file.name);
          data.kind = kindFromMime(req.file.mimetype);
        }
        return data;
      },
    ],
    beforeChange: [
      ({ data, req, originalDoc }) => {
        if (
          originalDoc?.id &&
          originalDoc.processing !== 'ready' &&
          data.processing === 'ready' &&
          !req.context.processed
        )
          throw new Error(
            'Only the media worker can mark pending media ready.',
          );
        if (req.file) {
          if (originalDoc?.hash && !req.context.processed)
            throw new Error(
              'Media is immutable. Upload a new asset and update the story reference.',
            );
          if (req.file.size > 150 * 1024 * 1024)
            throw new Error('Maximum upload size is 150 MB');
          data.hash = createHash('sha256').update(req.file.data).digest('hex');
          data.processing = req.context.processed
            ? 'ready'
            : /^(video|audio)\//.test(req.file.mimetype)
              ? 'pending'
              : 'ready';
        }
        return data;
      },
    ],
  },
};
