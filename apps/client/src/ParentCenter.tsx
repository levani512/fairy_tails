import { Text, Paper, Icon } from './Storybook';
import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  Platform,
  Animated,
  Easing,
  AccessibilityInfo,
  useWindowDimensions,
} from 'react-native';
import type { Language, Tag } from '../../../packages/shared/src/index';
import { type Child, type Family } from '../../../packages/shared/src/family';
import {
  cachedParent,
  refreshParent,
  parentRequest,
  loadFamily,
  saveChild,
  selectChild,
  syncFamily,
  signOut,
  importDeviceFamily,
  type Parent,
} from './family-store';
import { Button } from './components';
import { randomUUID } from './uuid';
import { s } from './features/family/styles';
import { languages } from './features/family/languageOptions';
import { chip } from './features/family/profileChip';
import { ChildProgress } from './features/family/ChildProgress';
import { ParentAccount } from './features/family/ParentAccount';
import { ParentGate } from './features/family/ParentGate';
import { ProfileEditor } from './features/family/ProfileEditor';

export function ParentCenter({
  onClose,
  language,
  onLanguage,
  tags,
  signInFailed,
  extras,
}: {
  onClose: () => void;
  language: Language;
  onLanguage: (language: Language) => void;
  tags: Tag[];
  signInFailed?: boolean;
  extras?: React.ReactNode;
}) {
  const { width } = useWindowDimensions();
  const popupScale = useRef(new Animated.Value(0.88)).current;
  useEffect(() => {
    let active = true;
    popupScale.setValue(0.88);
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (!active) return;
      if (reduced) popupScale.setValue(1);
      else
        Animated.timing(popupScale, {
          toValue: 1,
          duration: 250,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: Platform.OS !== 'web',
        }).start();
    });
    return () => {
      active = false;
      popupScale.stopAnimation();
    };
  }, [popupScale]);
  const [unlocked, setUnlocked] = useState(false);
  const [parent, setParent] = useState<Parent | null>(null),
    [providers, setProviders] = useState({ google: false, apple: false });
  const [family, setFamily] = useState<Family>({ children: [], attempts: [] });
  const [viewChild, setViewChild] = useState<string>(),
    [draft, setDraft] = useState<Child>(),
    [ageText, setAgeText] = useState('4'),
    [interest, setInterest] = useState('');
  const [error, setError] = useState(
    signInFailed
      ? 'Sign-in was cancelled or could not be completed. Please try again.'
      : '',
  );
  const [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true);
  async function reload() {
    const state = await loadFamily();
    setFamily(state);
    setViewChild((id) =>
      id && state.children.some((c) => c.id === id)
        ? id
        : (state.activeChildId ?? state.children[0]?.id),
    );
  }
  useEffect(() => {
    if (!unlocked) return;
    void (async () => {
      try {
        setParent(await cachedParent());
        await reload();
        const [account, config] = await Promise.all([
          refreshParent(),
          parentRequest<typeof providers>('config'),
        ]);
        setParent(account);
        setProviders(config);
        await syncFamily();
        await reload();
      } catch {
        setNotice(
          'Working on this device. Account sync is unavailable right now.',
        );
      } finally {
        setLoading(false);
      }
    })();
  }, [unlocked]);
  async function perform(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!draft) return;
    const age = Number(ageText);
    if (!draft.name.trim() || !/^\d+$/.test(ageText) || age < 1 || age > 17) {
      setError('Enter a nickname and an age from 1 to 17.');
      return;
    }
    const updated = {
      ...draft,
      age,
      interests: [
        ...new Set([
          ...draft.interests,
          ...(interest.trim() ? [interest.trim()] : []),
        ]),
      ],
    };
    await saveChild(updated);
    if (!family.activeChildId || family.activeChildId === updated.id)
      onLanguage(updated.language);
    setViewChild(updated.id);
    setDraft(undefined);
    setInterest('');
    await reload();
    try {
      await syncFamily();
      setNotice(
        parent ? 'Profile saved and synced.' : 'Profile saved on this device.',
      );
    } catch {
      setNotice(
        'Profile saved on this device. It will sync when you reconnect.',
      );
    }
  }
  const viewed = family.children.find((c) => c.id === viewChild);
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={[s.overlay, { padding: width < 600 ? 10 : 28 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss Parental Center"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <Animated.View
          style={[s.panel, { transform: [{ scale: popupScale }] }]}
        >
          <Paper />
          <View style={s.header}>
            <View>
              <Text style={s.title}>Parental Center</Text>
              <Text style={s.muted}>Little readers, growing every day</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close Parental Center"
              onPress={onClose}
              style={s.close}
            >
              <Icon name="close" size={26} />
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={s.content}
            keyboardShouldPersistTaps="handled"
          >
            {!unlocked ? (
              <ParentGate onUnlock={() => setUnlocked(true)} />
            ) : (
              <>
                {!!error && (
                  <Text accessibilityRole="alert" style={s.error}>
                    {error}
                  </Text>
                )}
                {!!notice && (
                  <Text accessibilityRole="status" style={s.muted}>
                    {notice}
                  </Text>
                )}

                <ParentAccount
                  parent={parent}
                  busy={busy}
                  loading={loading}
                  providers={providers}
                  setError={setError}
                  onSync={() =>
                    void perform(async () => {
                      await syncFamily();
                      await reload();
                      setNotice('Progress is up to date.');
                    })
                  }
                  onSignOut={() =>
                    void perform(async () => {
                      await syncFamily();
                      await signOut();
                      setParent(null);
                      await reload();
                    })
                  }
                  onImport={() =>
                    void perform(async () => {
                      await importDeviceFamily();
                      await reload();
                      setNotice(
                        'Device profiles and progress copied to your account.',
                      );
                    })
                  }
                />
                <View style={s.card}>
                  <Text style={s.heading}>Children</Text>
                  <Text style={s.muted}>
                    Choose “Use profile” before a quiz to save results for that
                    child. Use a nickname—no date of birth is needed.
                  </Text>
                  <View style={s.row}>
                    {family.children.map((child) =>
                      chip(
                        `${child.icon} ${child.name}${family.activeChildId === child.id ? ' · Active' : ''}`,
                        viewChild === child.id,
                        () => setViewChild(child.id),
                      ),
                    )}
                  </View>
                  {!family.children.length && (
                    <Text style={s.body}>
                      Create your first child profile to start tracking quiz
                      progress.
                    </Text>
                  )}
                  <View style={s.row}>
                    <Button
                      quiet
                      onPress={() => {
                        setDraft({
                          id: randomUUID(),
                          name: '',
                          icon: '🐻',
                          age: 4,
                          interests: [],
                          language,
                        });
                        setAgeText('4');
                        setInterest('');
                        setError('');
                      }}
                    >
                      + Add child
                    </Button>
                    {viewed && (
                      <>
                        <Button
                          quiet
                          onPress={() => {
                            setDraft({
                              ...viewed,
                              interests: [...viewed.interests],
                            });
                            setAgeText(String(viewed.age));
                            setInterest('');
                            setError('');
                          }}
                        >
                          Edit profile
                        </Button>
                        <Button
                          disabled={busy || viewed.id === family.activeChildId}
                          onPress={() =>
                            void perform(async () => {
                              await selectChild(viewed.id);
                              onLanguage(viewed.language);
                              await reload();
                              setNotice(
                                `${viewed.name} is ready to read and take quizzes.`,
                              );
                            })
                          }
                        >
                          Use profile
                        </Button>
                      </>
                    )}
                  </View>
                  {draft && (
                    <ProfileEditor
                      draft={draft}
                      setDraft={setDraft}
                      isNew={!family.children.some((c) => c.id === draft.id)}
                      ageText={ageText}
                      setAgeText={setAgeText}
                      interest={interest}
                      setInterest={setInterest}
                      language={language}
                      tags={tags}
                      busy={busy}
                      onSave={() => void perform(save)}
                    />
                  )}
                </View>
                {viewed && <ChildProgress viewed={viewed} family={family} />}
                <View style={s.card}>
                  <Text style={s.heading}>Story language</Text>
                  <View style={s.row}>
                    {(Object.keys(languages) as Language[]).map((code) =>
                      chip(languages[code], language === code, () =>
                        onLanguage(code),
                      ),
                    )}
                  </View>
                  <Text style={s.muted}>
                    Changes the lobby and the language requested when opening
                    stories.
                  </Text>
                </View>
                {extras}
              </>
            )}
            <Button quiet onPress={onClose}>
              Back to stories
            </Button>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
