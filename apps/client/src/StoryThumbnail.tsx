import React, { useEffect, useState } from 'react';
import { Image } from 'expo-image';
import type { Preview } from '../../../packages/shared/src';
import { thumbnailURL } from './thumbnail-cache';

type Props = Pick<
  React.ComponentProps<typeof Image>,
  'style' | 'accessibilityLabel' | 'contentFit'
> & {
  story: Preview;
};

export function StoryThumbnail({ story, ...props }: Props) {
  const [failed, setFailed] = useState<string>();
  const thumbnail = story.thumbnail ?? story.cover;
  const asset = failed === thumbnail.url ? story.cover : thumbnail;
  const [image, setImage] = useState<{ hash: string; uri: string }>();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void thumbnailURL(asset, signal)
      .catch(() => {
        if (signal.aborted) return;
        if (asset.url !== story.cover.url) {
          setFailed(thumbnail.url);
          return;
        }
        return asset.url;
      })
      .then((uri) => {
        if (uri && !signal.aborted) setImage({ hash: asset.hash, uri });
      });
    return () => controller.abort();
  }, [asset.url, asset.hash, story.cover.url, thumbnail.url]);
  return (
    <Image
      {...props}
      source={image?.hash === asset.hash ? image.uri : undefined}
      contentFit={props.contentFit ?? 'cover'}
      onError={() => setFailed(thumbnail.url)}
    />
  );
}
