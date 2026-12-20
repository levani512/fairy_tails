import type { Asset } from '../../../packages/shared/src';
import { assetStore } from './storageAdapter';

export function thumbnailURL(asset: Asset, lifetime: AbortSignal) {
  return assetStore.resolve(asset, lifetime);
}
