import { Text } from '../src/Storybook';
import React, { useEffect, useMemo, useState } from 'react';
import { View, FlatList } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ReaderSafeArea, useReaderDimensions } from '../src/ReaderSafeArea';
import type { Preview, Language } from '../../../packages/shared/src/index';
import { metadata, type Guest } from '../src/storage';
import {
  Button,
  StoryCard,
  LoadingScreen,
  styles as s,
} from '../src/components';
import { TagPicker } from '../src/features/lobby/LobbyFilters';
import { LobbyHeader, CharacterShelf } from '../src/LobbyHeader';
import { matchesLobby, childAgeGroup, rankedStories } from '../src/lobby';
import { ParentCenter } from '../src/ParentCenter';
import {
  loadFamily,
  loadReader,
  toggleReaderFavorite,
} from '../src/family-store';
import type { Child } from '../../../packages/shared/src/family';
import { enterStoryFullscreen } from '../src/fullscreen';

import { useCatalog } from '../src/features/lobby/useCatalog';
import { useTaxonomy } from '../src/features/lobby/useTaxonomy';
import { useDownloads } from '../src/features/lobby/useDownloads';
import { StoryDetailsSheet } from '../src/features/lobby/StoryDetailsSheet';
import { FavoritePrompt } from '../src/features/lobby/FavoritePrompt';
import {
  DevelopmentAccess,
  useDevelopmentAccess,
} from '../src/features/lobby/DevelopmentAccess';

export default function Home() {
  return (
    <ReaderSafeArea>
      <LobbyContent />
    </ReaderSafeArea>
  );
}

function LobbyContent() {
  const router = useRouter(),
    { completed, parents, signin } = useLocalSearchParams<{
      completed?: string;
      parents?: string;
      signin?: string;
    }>(),
    { width, height } = useReaderDimensions();
  const columns = width >= 1000 ? 4 : width >= 700 ? 3 : 2;
  const [contentWidth, setContentWidth] = useState(width - 32);
  const [activeChild, setActiveChild] = useState<Child>();
  async function refreshActiveChild() {
    const family = await loadFamily();
    const child = family.children.find(
      (child) => child.id === family.activeChildId,
    );
    const reader = await loadReader();
    if (reader.id !== guest?.id) setItems([]);
    setGuest(reader);
    setActiveChild(child);
    setAge(child ? childAgeGroup(child.age) : '');
    setTag([]);
    setCategory('');
    setCharactersFilter([]);
    if (child) changeLanguage(child.language);
    else {
      const saved = await metadata.get('story-language');
      if (saved === 'en' || saved === 'es' || saved === 'ka')
        setLanguage(saved);
    }
    if (completed && !reader.favorites.includes(completed))
      setPrompt(completed);
  }
  function changeLanguage(value: Language) {
    setLanguage(value);
    void metadata.set('story-language', value);
  }
  const [age, setAge] = useState(''),
    [tagsOpen, setTagsOpen] = useState(false),
    [tag, setTag] = useState<string[]>([]),
    [category, setCategory] = useState(''),
    [selectedCharacters, setCharactersFilter] = useState<string[]>([]),
    [language, setLanguage] = useState<Language>('en'),
    [tab, setTab] = useState('home'),
    [selected, setSelected] = useState<Preview | null>(null),
    [guest, setGuest] = useState<Guest>(),
    [prompt, setPrompt] = useState<string>(),
    [parent, setParent] = useState(false);
  const controls = useDownloads(language, setSelected, () => setParent(true));
  const {
    download,
    downloadError,
    downloadStatus,
    downloadPercent,
    setDownloadError,
  } = controls;
  const downloadAlert = !!downloadError && (
    <Text accessibilityRole="alert" style={{ color: '#A33', padding: 14 }}>
      {downloadError}
    </Text>
  );
  useEffect(() => {
    if (parents === '1') setParent(true);
    void refreshActiveChild();
  }, [completed]);

  const development = useDevelopmentAccess(completed);
  const { tags, categories, characters } = useTaxonomy();
  const { items, setItems, error, setError, loading, load } = useCatalog(
    language,
    tab,
    guest,
    controls.setStates,
  );
  const selectedStory =
    items.find((item) => item.id === selected?.id) ?? selected;
  const favorite = (id: string) => {
    void toggleReaderFavorite(id)
      .then((g) => {
        setGuest(g);
        if (tab === 'favorites' && !g.favorites.includes(id))
          setItems((rows) => rows.filter((r) => r.id !== id));
      })
      .catch((e) => setError(String(e)));
  };
  const play = (story: Preview, resume = false, quiz = false) => {
    void enterStoryFullscreen();
    setSelected(null);
    router.push({
      pathname: '/player/[id]',
      params: {
        id: story.id,
        language,
        ...(resume ? { resume: '1' } : {}),
        ...(quiz ? { quiz: '1' } : {}),
      },
    });
  };
  const ageMatches = useMemo(
    () => items.filter((story) => matchesLobby(story, age, [], '')),
    [items, age],
  );
  const visibleStories = useMemo(() => {
    const filtered = ageMatches.filter((story) =>
      matchesLobby(story, age, tag, category, selectedCharacters),
    );
    return activeChild && tab !== 'favorites'
      ? rankedStories(
          filtered,
          activeChild.interests,
          tags,
          categories,
          characters,
        )
      : filtered;
  }, [
    ageMatches,
    age,
    tag,
    category,
    selectedCharacters,
    activeChild,
    tab,
    tags,
    categories,
    characters,
  ]);
  return (
    <View style={{ flex: 1 }}>
      <FlatList
        key={columns}
        numColumns={columns}
        data={visibleStories}
        contentContainerStyle={{
          maxWidth: 1240,
          width: '100%',
          alignSelf: 'center',
          padding: width < 600 ? 16 : 32,
          ...(width > height && height <= 520 && { paddingTop: 12 }),
          paddingBottom: 40,
        }}
        columnWrapperStyle={{ gap: width < 600 ? 12 : 18, marginBottom: 18 }}
        ListHeaderComponent={
          <View onLayout={(e) => setContentWidth(e.nativeEvent.layout.width)}>
            <LobbyHeader
              openTags={() => setTagsOpen(true)}
              child={activeChild}
              language={language}
              setLanguage={changeLanguage}
              favorites={tab === 'favorites'}
              toggleFavorites={() =>
                setTab(tab === 'favorites' ? 'home' : 'favorites')
              }
              openParents={() => setParent(true)}
              age={age}
              setAge={setAge}
              selectedTags={tag}
              setTags={setTag}
              category={category}
              setCategory={setCategory}
              categories={categories}
              selectedCharacters={selectedCharacters}
              setCharacters={setCharactersFilter}
              tags={tags}
              stories={ageMatches}
              guest={guest}
              onResume={(story) =>
                story.locked ? setSelected(story) : play(story, true)
              }
            />
            {!!error && (
              <View style={{ padding: 18, gap: 8 }}>
                <Text style={s.body}>
                  You may be offline. Saved stories can still be opened.
                </Text>
                <Text style={s.small}>{error}</Text>
                <Button onPress={() => void load()}>Try again</Button>
              </View>
            )}
            {!selected && downloadAlert}
          </View>
        }
        renderItem={({ item }) => (
          <View
            style={{
              width:
                (contentWidth - (columns - 1) * (width < 600 ? 12 : 18)) /
                columns,
            }}
          >
            <StoryCard
              story={item}
              onPress={() => setSelected(item)}
              favorite={guest?.favorites.includes(item.id) ?? false}
              onFavorite={() => favorite(item.id)}
              status={downloadStatus(item.id)}
              downloadProgress={downloadPercent(item.id)}
              onDownload={() => void download(item)}
            />
          </View>
        )}
        ListEmptyComponent={
          loading ? (
            <LoadingScreen />
          ) : (
            <View style={{ padding: 40 }}>
              <Text style={s.cardTitle}>
                {tab === 'favorites'
                  ? 'Your favorite tales will live here.'
                  : 'No tales here just yet.'}
              </Text>
              <Text style={s.body}>Try another language or filter.</Text>
            </View>
          )
        }
        ListFooterComponent={
          <View>
            {loading && items.length > 0 && <LoadingScreen />}
            <CharacterShelf
              characters={characters}
              selected={selectedCharacters}
              onSelect={(id) =>
                setCharactersFilter(
                  selectedCharacters.includes(id)
                    ? selectedCharacters.filter((item) => item !== id)
                    : [...selectedCharacters, id],
                )
              }
            />
            <Text style={[s.small, { textAlign: 'center', marginTop: 24 }]}>
              {activeChild
                ? `${activeChild.icon} Reading as ${activeChild.name} · Quiz progress is saved to this profile`
                : 'Choose a child profile to save quiz progress.'}
            </Text>
            <Text style={[s.small, { textAlign: 'center', padding: 24 }]}>
              Made for little dreamers · No ads. Just stories.
            </Text>
          </View>
        }
      />
      {tagsOpen && (
        <TagPicker
          tags={tags}
          language={language}
          selectedTags={tag}
          setTags={setTag}
          close={() => setTagsOpen(false)}
        />
      )}
      <StoryDetailsSheet
        selected={selected}
        selectedStory={selectedStory}
        width={width}
        language={language}
        guest={guest}
        favorite={favorite}
        controls={controls}
        downloadAlert={downloadAlert}
        onDismiss={() => setSelected(null)}
        onLocked={() => setParent(true)}
        play={play}
      />
      <FavoritePrompt
        prompt={prompt}
        favorite={favorite}
        onDismiss={() => setPrompt(undefined)}
      />
      {parent && (
        <ParentCenter
          language={language}
          onLanguage={changeLanguage}
          tags={tags}
          signInFailed={signin === 'failed'}
          onClose={() => {
            setParent(false);
            void refreshActiveChild();
          }}
          extras={
            <DevelopmentAccess
              settings={development}
              onChange={() => {
                setSelected(null);
                void load();
              }}
              onError={setDownloadError}
            />
          }
        />
      )}
    </View>
  );
}
