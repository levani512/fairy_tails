import { Text, Icon } from './Storybook';
import React from 'react';
import { View, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { StoryThumbnail } from './StoryThumbnail';
import type { Preview } from '../../../packages/shared/src/index';
import { colors as c } from './theme';
export function Button({
  children,
  onPress,
  quiet = false,
  disabled = false,
  icon,
}: {
  children: React.ReactNode;
  onPress: () => void;
  quiet?: boolean;
  disabled?: boolean;
  icon?: React.ComponentProps<typeof Icon>['name'];
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: quiet ? '#F5EBD9' : c.orange,
          opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
        },
      ]}
    >
      {icon && <Icon name={icon} size={20} color={quiet ? c.ink : '#FFFFFF'} />}
      <Text
        style={{
          fontSize: 16,
          fontWeight: '700',
          color: quiet ? c.ink : '#FFFFFF',
        }}
      >
        {children}
      </Text>
    </Pressable>
  );
}
export function LoadingScreen() {
  return (
    <View style={{ padding: 50, alignItems: 'center', gap: 16 }}>
      <ActivityIndicator color={c.green} />
      <Text style={styles.body}>Opening a little world of wonder…</Text>
    </View>
  );
}
export function StoryLoadingScreen({
  progress,
  onCancel,
}: {
  progress?: number;
  onCancel: () => void;
}) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 18 }}>
      <Text style={{ fontSize: 22, fontWeight: '800' }}>
        {progress === undefined ? 'Opening story…' : `Getting your story ready… ${progress}%`}
      </Text>
      {progress === undefined ? (
        <ActivityIndicator color={c.green} />
      ) : (
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Loading story"
          accessibilityValue={{ min: 0, max: 100, now: progress }}
          style={{ width: '70%', maxWidth: 360, backgroundColor: c.line, borderRadius: 8 }}
        >
          <View style={{ width: `${progress}%`, height: 12, backgroundColor: c.green, borderRadius: 8 }} />
        </View>
      )}
      <Button quiet onPress={onCancel}>Back to stories</Button>
    </View>
  );
}
export function IconButton({
  label,
  icon,
  onPress,
  active = false,
  busy = false,
  disabled = false,
  progress,
}: {
  label: string;
  icon: React.ComponentProps<typeof Icon>['name'];
  onPress: () => void;
  active?: boolean;
  busy?: boolean;
  disabled?: boolean;
  progress?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: busy || disabled }}
      disabled={busy || disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: c.line,
        backgroundColor: active ? '#E4ECD5' : '#F5EBD9',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {busy && progress !== undefined ? (
        <DownloadProgress progress={progress} />
      ) : busy ? (
        <ActivityIndicator size="small" color={c.ink} />
      ) : (
        <Icon
          name={icon === 'downloaded' ? 'download' : icon}
          size={23}
          color={active ? c.green : c.ink}
          filled={active && icon === 'heart'}
        />
      )}
      {!busy && icon === 'downloaded' && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: -4,
            bottom: -4,
            width: 16,
            height: 16,
            borderRadius: 8,
            backgroundColor: '#4f873d',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="check" size={12} color="#ffffff" />
        </View>
      )}
    </Pressable>
  );
}
function DownloadProgress({ progress }: { progress: number }) {
  const percent = Math.max(0, Math.min(100, Math.floor(progress)));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Downloading story"
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={{ width: 34, alignItems: 'center', gap: 1 }}
    >
      <Icon name="download" size={16} color={c.green} />
      <Text
        style={{
          fontSize: 10,
          lineHeight: 12,
          fontWeight: '800',
          color: c.green,
        }}
      >
        {percent}%
      </Text>
      <View
        style={{
          width: 30,
          height: 3,
          borderRadius: 2,
          backgroundColor: c.line,
          overflow: 'hidden',
        }}
      >
        <View
          style={{ width: `${percent}%`, height: 3, backgroundColor: c.green }}
        />
      </View>
    </View>
  );
}
export function StoryCard({
  story,
  onPress,
  favorite,
  onFavorite,
  status,
  onDownload,
  downloadProgress,
}: {
  story: Preview;
  onPress: () => void;
  favorite: boolean;
  onFavorite: () => void;
  status: string;
  onDownload: () => void;
  downloadProgress?: number;
}) {
  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Read ${story.title}`}
        onPress={onPress}
      >
        <StoryThumbnail
          story={story}
          style={{ width: '100%', aspectRatio: 1.65, borderRadius: 16 }}
        />
        {story.access === 'premium' && (
          <View
            style={{
              position: 'absolute',
              top: 8,
              left: 8,
              padding: 6,
              borderRadius: 12,
              backgroundColor: c.paper,
            }}
          >
            <Text style={styles.small}>
              {story.locked ? '♜ Premium' : '✧ Premium included'}
            </Text>
          </View>
        )}
      </Pressable>
      <View style={{ padding: 8, gap: 6 }}>
        <Pressable onPress={onPress}>
          <Text style={styles.cardTitle}>{story.title}</Text>
        </Pressable>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            minHeight: 44,
            flexWrap: 'nowrap',
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
            <Icon name="person" size={15} />
            <Text style={styles.small}>
              {story.minAge}–{story.maxAge}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={favorite ? 'Remove favorite' : 'Add favorite'}
            onPress={onFavorite}
            style={styles.icon}
          >
            <Icon name="heart" size={22} color={c.orange} filled={favorite} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${status === 'downloaded' ? 'Available offline' : status === 'downloading' ? 'Saving' : status === 'error' ? 'Retry download' : 'Download'} ${story.title}`}
            onPress={onDownload}
            disabled={status === 'downloading'}
            style={[styles.icon, { marginLeft: 'auto' }]}
          >
            {status === 'downloading' ? (
              <DownloadProgress progress={downloadProgress ?? 0} />
            ) : (
              <Icon
                name={
                  status === 'downloaded'
                    ? 'check'
                    : status === 'error'
                      ? 'replay'
                      : 'download'
                }
                size={22}
                color={status === 'downloaded' ? c.green : c.ink}
              />
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}
export const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    gap: 9,
    borderWidth: 1,
    borderColor: '#CD8E4540',
    boxShadow: '0px 2px 2px #62421D15',
    minHeight: 48,
    borderRadius: 24,
    paddingVertical: 13,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { fontSize: 17, lineHeight: 27, color: c.ink },
  small: { fontSize: 13, color: c.muted, lineHeight: 21 },
  title: { fontSize: 40, fontWeight: '700', color: c.ink, letterSpacing: -1.3 },
  card: {
    backgroundColor: '#FFFCF5A6',
    boxShadow: '0px 2px 1px #62421D1C',
    borderRadius: 24,
    padding: 7,
    borderWidth: 1,
    borderColor: c.line,
    flex: 1,
  },
  cardTitle: { fontSize: 20, lineHeight: 23, fontWeight: '900', color: c.ink },
  icon: {
    width: 44,
    height: 44,
    flexShrink: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    flexWrap: 'wrap',
  },
});
