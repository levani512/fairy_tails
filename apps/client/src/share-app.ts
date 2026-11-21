import { Share } from 'react-native';

export async function shareApp(): Promise<void> {
  await Share.share({
    title: 'FairyTails',
    message: 'Read, watch and explore stories with FairyTails! https://fairy-tails-1.onrender.com',
  });
}
