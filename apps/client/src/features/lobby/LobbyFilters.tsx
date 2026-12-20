import React, { useState, useRef } from 'react';
import {
  View,
  ScrollView,
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import type {
  Category,
  Tag,
  Language,
} from '../../../../../packages/shared/src/index';
import { Text, TextInput, Paper, Icon } from '../../Storybook';
import { colors as c } from '../../theme';
import { Button, IconButton, styles } from '../../components';
import { ageGroups } from '../../lobby';
import { Pill } from './Pill';
import { matchingTags, tagLabel, toggleTag } from './tagSearch';

type Props = {
  openTags: () => void;
  category: string;
  categories: Category[];
  setCategory: (category: string) => void;
  age: string;
  setAge: (age: string) => void;
  language: Language;
  tags: Tag[];
  selectedTags: string[];
  setTags: (ids: string[]) => void;
};

function CategoryRow({
  category,
  categories,
  setCategory,
}: Pick<Props, 'category' | 'categories' | 'setCategory'>) {
  const row = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  const [content, setContent] = useState(0);
  const [end, setEnd] = useState(false);
  const offset = useRef(0);
  const showArrow = content > width + 1 && width > 0;
  const { width: screenWidth, height } = useWindowDimensions();
  const compact = screenWidth > height && height <= 520;
  return (
    <View style={[s.row, { marginBottom: compact ? 8 : 18 }]}>
      <ScrollView
        ref={row}
        horizontal
        showsHorizontalScrollIndicator={false}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onContentSizeChange={(value) => setContent(value)}
        onScroll={({ nativeEvent: e }) => {
          offset.current = e.contentOffset.x;
          setEnd(
            e.contentOffset.x + e.layoutMeasurement.width >=
              e.contentSize.width - 2,
          );
        }}
        scrollEventThrottle={32}
        style={s.scroll}
        contentContainerStyle={{ gap: 10, flexGrow: 1 }}
      >
        {[{ id: '', name: 'All Stories' }, ...categories].map(
          ({ id, name }) => (
            <View key={id} style={screenWidth >= 600 && { flexGrow: 1 }}>
              <Pill active={category === id} onPress={() => setCategory(id)}>
                {name}
              </Pill>
            </View>
          ),
        )}
      </ScrollView>
      {showArrow && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={end ? 'First categories' : 'More categories'}
          style={s.chevron}
          onPress={() => {
            row.current?.scrollTo({
              x: end ? 0 : offset.current + Math.max(1, width - 64),
            });
          }}
        >
          <Icon name={end ? 'back' : 'next'} color={c.ink} size={20} />
        </Pressable>
      )}
    </View>
  );
}

export function TagPicker({
  tags,
  language,
  selectedTags,
  setTags,
  close,
}: Pick<Props, 'tags' | 'language' | 'selectedTags' | 'setTags'> & {
  close: () => void;
}) {
  const [query, setQuery] = useState('');
  const [selection, setSelection] = useState(selectedTags);
  const { width, height } = useWindowDimensions();
  const compact = height <= 520;
  const matches = matchingTags(tags, language, query);
  return (
    <Modal transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          s.overlay,
          {
            paddingHorizontal: compact ? 50 : 16,
            paddingVertical: compact ? 12 : 44,
          },
        ]}
      >
        <Pressable
          accessibilityLabel="Dismiss tag picker"
          accessibilityRole="button"
          style={StyleSheet.absoluteFill}
          onPress={close}
        />
        <View
          style={[
            s.sheet,
            {
              padding: width < 360 || compact ? 12 : 20,
              gap: compact ? 8 : 14,
            },
          ]}
        >
          <Paper />
          <View style={s.row}>
            <Text accessibilityRole="header" style={s.heading}>
              Story tags
            </Text>
            <Text accessibilityLiveRegion="polite" style={s.count}>
              {selection.length} selected
            </Text>
            <IconButton label="Close tag picker" icon="close" onPress={close} />
          </View>
          <TextInput
            accessibilityLabel="Search tags"
            placeholder="Search tags"
            placeholderTextColor={c.muted}
            autoCapitalize="none"
            autoCorrect={false}
            value={query}
            onChangeText={setQuery}
            style={s.search}
          />
          <ScrollView
            style={{ minHeight: 0, flexShrink: 1 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.tags}
          >
            {matches.map((t) => (
              <Pill
                key={t.id}
                active={selection.includes(t.id)}
                onPress={() => setSelection((prev) => toggleTag(prev, t.id))}
              >
                {tagLabel(t, language)}
              </Pill>
            ))}
            {!matches.length && (
              <Text style={styles.body}>
                No matching tags. Try another word.
              </Text>
            )}
          </ScrollView>
          <View style={[s.row, s.actions]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSelection([]);
                setQuery('');
              }}
              style={s.clear}
            >
              <Text style={s.clearText}>Clear tags</Text>
            </Pressable>
            <Button
              onPress={() => {
                setTags(selection);
                close();
              }}
            >
              Apply
            </Button>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function LobbyFilters(props: Props) {
  const { width, height } = useWindowDimensions();
  const compact = width > height && height <= 520;
  const { language, tags, selectedTags, setTags, age, setAge } = props;

  const topics = tags.filter((t) => t.active);
  const label = compact ? 'Tags' : 'More';
  const more = topics.length > 0 && (
    <Pill
      label={'More tags, ' + selectedTags.length + ' selected'}
      active={!!selectedTags.length}
      onPress={props.openTags}
    >
      {selectedTags.length
        ? label + ' (' + selectedTags.length + ')'
        : label + ' ⌄'}
    </Pill>
  );
  return (
    <>
      <CategoryRow {...props} />
      <View style={[s.row, { marginBottom: compact ? 0 : 12 }]}>
        <Text style={s.label}>Age:</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={s.scroll}
          contentContainerStyle={s.chips}
        >
          {ageGroups.map((a) => (
            <Pill key={a} active={a === age} onPress={() => setAge(a)}>
              {a || 'All'}
            </Pill>
          ))}
        </ScrollView>
        {compact && more}
      </View>
      {!compact && topics.length > 0 && (
        <View style={[s.row, { marginBottom: 12 }]}>
          <Icon name="tag" size={22} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0, flexShrink: 1, minWidth: 0 }}
            contentContainerStyle={s.chips}
          >
            {topics.slice(0, 3).map((t) => (
              <Pill
                key={t.id}
                active={selectedTags.includes(t.id)}
                onPress={() => setTags(toggleTag(selectedTags, t.id))}
              >
                {tagLabel(t, language)}
              </Pill>
            ))}
          </ScrollView>
          {more}
        </View>
      )}
    </>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  scroll: { minWidth: 0, flex: 1 },
  chips: { gap: 8 },
  label: { fontSize: 17, fontWeight: '700', color: c.ink },
  chevron: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFAEF',
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 22,
  },
  overlay: {
    flex: 1,
    backgroundColor: '#432B1E80',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheet: {
    maxHeight: '100%',
    maxWidth: 580,
    width: '100%',
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: c.paper,
  },
  heading: { fontSize: 22, fontWeight: '900', flex: 1 },
  count: { fontSize: 14, fontWeight: '700', color: '#546E36' },
  search: {
    fontSize: 16,
    minHeight: 44,
    borderWidth: 1,
    borderColor: c.line,
    paddingHorizontal: 14,
    borderRadius: 14,
    color: c.ink,
    backgroundColor: c.white,
  },
  tags: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', paddingVertical: 3 },
  actions: {
    justifyContent: 'space-between',
    borderColor: c.line,
    borderTopWidth: 1,
    paddingTop: 10,
  },
  clear: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  clearText: { color: '#546E36', fontWeight: '800', fontSize: 16 },
});
