import { Text, Icon, Brand } from './Storybook';
import React, { useEffect, useState } from 'react';
import {
  View,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { StoryThumbnail } from './StoryThumbnail';
import type {
  Language,
  Preview,
  Tag,
  Category,
  Character,
} from '../../../packages/shared/src/index';
import type { Guest } from './storage';
import { Pill } from './features/lobby/Pill';
import { LobbyFilters } from './features/lobby/LobbyFilters';
import { continueReading } from './lobby';
import { colors as c } from './theme';
import { api } from './api';
import type { Manifest } from '../../../packages/shared/src/index';

function ReadingProgress({
  story,
  page,
  language,
}: {
  story: Preview;
  page: number;
  language: Language;
}) {
  const [legacyCount, setCount] = useState<number>();
  const count = story.pageCount ?? legacyCount;
  useEffect(() => {
    if (story.pageCount !== undefined) return;
    const controller = new AbortController();
    setCount(undefined);
    api
      .get<Manifest>(
        `/stories/${encodeURIComponent(story.id)}/manifest`,
        { language },
        controller.signal,
      )
      .then((manifest) => {
        if (!controller.signal.aborted) setCount(manifest.pages.length);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [story.id, story.updatedAt, story.pageCount, language]);
  const percent = count
    ? Math.min(100, Math.round((page / Math.max(1, count - 1)) * 100))
    : undefined;
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: 14 }}>
        Continue · {percent === undefined ? `Page ${page + 1}` : `${percent}%`}
      </Text>
      {percent !== undefined && (
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Reading progress"
          accessibilityValue={{ min: 0, max: 100, now: percent }}
          style={{
            height: 9,
            borderRadius: 5,
            backgroundColor: '#E4DED3',
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              width: `${percent}%`,
              height: '100%',
              borderRadius: 5,
              backgroundColor: c.green,
            }}
          />
        </View>
      )}
    </View>
  );
}

export function LobbyHeader({
  language,
  setLanguage,
  favorites,
  toggleFavorites,
  openParents,
  openTags,
  age,
  setAge,
  selectedTags,
  setTags,
  category,
  setCategory,
  categories,
  selectedCharacters,
  setCharacters,
  tags,
  stories,
  guest,
  onResume,
  child,
}: {
  language: Language;
  setLanguage: (l: Language) => void;
  favorites: boolean;
  toggleFavorites: () => void;
  openTags: () => void;
  openParents: () => void;
  age: string;
  setAge: (a: string) => void;
  selectedTags: string[];
  setTags: (t: string[]) => void;
  category: string;
  categories: Category[];
  selectedCharacters: string[];
  setCharacters: (ids: string[]) => void;
  setCategory: (c: string) => void;
  tags: Tag[];
  stories: Preview[];
  guest?: Guest;
  child?: { name: string; icon: string };
  onResume: (s: Preview) => void;
}) {
  const { width, height } = useWindowDimensions();
  const compact = width > height && height <= 520;
  const phone = width < 600 || compact;
  const [languagesOpen, setLanguagesOpen] = useState(false);
  const story = continueReading(stories, guest, language);
  const filtered =
    !!category || selectedTags.length > 0 || selectedCharacters.length > 0;
  return (
    <View>
      <View
        style={[l.header, { marginBottom: compact ? 10 : phone ? 24 : 30 }]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="All stories home"
          onPress={() => {
            setCategory('');
            setCharacters([]);
            setAge('');
            setTags([]);
            if (favorites) toggleFavorites();
          }}
        >
          <Brand small={phone} />
        </Pressable>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: phone ? 4 : 12,
          }}
        >
          <Pill
            label="Choose story language"
            active={languagesOpen}
            onPress={() => setLanguagesOpen(!languagesOpen)}
          >
            {language.toUpperCase()}⌄
          </Pill>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Favorites"
            accessibilityState={{ selected: favorites }}
            onPress={toggleFavorites}
            style={l.heart}
          >
            <Icon
              name="heart"
              size={phone ? 25 : 32}
              color={c.orange}
              filled={favorites}
            />
          </Pressable>
          <Pill
            label={child ? `${child.name} profile` : 'Choose a child profile'}
            onPress={openParents}
          >
            {child ? `${child.icon} ${child.name}` : 'Choose profile'}
          </Pill>
        </View>
      </View>
      {languagesOpen && (
        <View
          style={[l.wrap, { justifyContent: 'flex-end', marginBottom: 18 }]}
        >
          {(['en', 'es', 'ka'] as Language[]).map((code) => (
            <Pill
              key={code}
              active={language === code}
              onPress={() => {
                setLanguage(code);
                setLanguagesOpen(false);
              }}
            >
              {{ en: 'English', es: 'Español', ka: 'ქართული' }[code]}
            </Pill>
          ))}
        </View>
      )}
      <LobbyFilters
        openTags={openTags}
        language={language}
        category={category}
        setCategory={setCategory}
        categories={categories}
        age={age}
        setAge={setAge}
        selectedTags={selectedTags}
        setTags={setTags}
        tags={tags}
      />
      {!!(filtered || age) && (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setCategory('');
            setCharacters([]);
            setTags([]);
            setAge('');
          }}
          style={{
            position: 'absolute',
            bottom: 12,
            right: 0,
            paddingVertical: 10,
            minHeight: 44,
            justifyContent: 'center',
            zIndex: 1,
          }}
        >
          <Text style={{ color: c.green, fontWeight: '600' }}>
            Clear filters ×
          </Text>
        </Pressable>
      )}
      {!favorites && !filtered && story && (
        <View style={{ marginTop: 20, marginBottom: 12 }}>
          <Text style={l.heading}>Continue Reading</Text>
          <Pressable
            key={story.id}
            accessibilityRole="button"
            accessibilityLabel={`Continue reading ${story.title}`}
            onPress={() => onResume(story)}
            style={l.resume}
          >
            <StoryThumbnail
              story={story}
              style={{
                width: phone ? 92 : 180,
                aspectRatio: 1.65,
                borderRadius: 14,
              }}
            />
            <View style={{ flex: 1, gap: 8 }}>
              <Text
                numberOfLines={2}
                style={[l.storyTitle, { fontSize: phone ? 17 : 24 }]}
              >
                {story.title}
              </Text>
              <ReadingProgress
                story={story}
                page={guest?.progress[`${story.id}:${language}`] ?? 0}
                language={language}
              />
            </View>
            <View style={l.play}>
              <Icon name="play" size={23} color="#FFF9EF" filled />
            </View>
          </Pressable>
        </View>
      )}
      <Text
        style={[
          l.heading,
          {
            marginTop: compact ? 8 : 22,
            paddingRight: filtered || age ? 108 : 0,
          },
        ]}
      >
        {favorites
          ? 'Your Favorites'
          : filtered
            ? !category
              ? 'Matching Stories'
              : (categories.find((c) => c.id === category)?.name ??
                'Matching Stories')
            : 'Stories for You'}
      </Text>
    </View>
  );
}
export function CharacterShelf({
  characters,
  selected,
  onSelect,
}: {
  characters: Character[];
  selected: string[];
  onSelect: (id: string) => void;
}) {
  const { width } = useWindowDimensions();
  const phone = width < 600;
  if (!characters.length) return null;
  return (
    <View style={{ marginTop: 20, marginBottom: 8 }}>
      <Text style={l.heading}>Meet the Characters</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          gap: phone ? 14 : 28,
          paddingBottom: 4,
          flexGrow: 1,
        }}
      >
        {characters.map((character) => (
          <Pressable
            key={character.id}
            accessibilityRole="button"
            accessibilityLabel={`Filter by ${character.name}`}
            accessibilityState={{ selected: selected.includes(character.id) }}
            onPress={() => onSelect(character.id)}
            style={{
              flexDirection: phone ? 'column' : 'row',
              alignItems: 'center',
              gap: phone ? 6 : 12,
              width: phone ? 105 : 260,
              flexGrow: phone ? 0 : 1,
            }}
          >
            <View
              style={{
                padding: 4,
                borderRadius: 50,
                borderWidth: 3,
                borderColor: selected.includes(character.id)
                  ? c.green
                  : 'transparent',
              }}
            >
              <Image
                source={character.image.url}
                contentFit="cover"
                style={{
                  width: phone ? 82 : 108,
                  height: phone ? 82 : 108,
                  borderRadius: 54,
                }}
              />
            </View>
            <Text
              style={[
                l.storyTitle,
                {
                  fontSize: phone ? 16 : 20,
                  textAlign: phone ? 'center' : 'left',
                  flexShrink: 1,
                },
              ]}
            >
              {character.name}
              {selected.includes(character.id) ? ' ✓' : ''}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
export const l = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  logo: { fontWeight: '800', color: '#DC721D', letterSpacing: -1.2 },
  heart: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  heading: {
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.6,
    color: c.ink,
    marginBottom: 16,
  },
  storyTitle: { color: c.ink, fontWeight: '900' },
  resume: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FFFCF280',
    boxShadow: '0px 2px 1px #62421D16',
    borderWidth: 1,
    borderColor: c.line,
    padding: 12,
    borderRadius: 22,
    marginBottom: 10,
  },
  play: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.orange,
    borderWidth: 1,
    borderColor: '#C56019',
    boxShadow: 'inset 0px 2px 2px #FFFFFF55',
  },
});
