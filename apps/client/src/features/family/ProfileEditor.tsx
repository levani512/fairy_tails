import { Text, TextInput } from '../../Storybook';
import React from 'react';
import { View } from 'react-native';
import type { Language, Tag } from '../../../../../packages/shared/src/index';
import {
  childIcons,
  type Child,
} from '../../../../../packages/shared/src/family';
import { Button } from '../../components';
import { s } from './styles';
import { languages } from './languageOptions';
import { chip } from './profileChip';

export function ProfileEditor({
  draft,
  setDraft,
  ageText,
  setAgeText,
  interest,
  setInterest,
  isNew,
  busy,
  onSave,
  tags,
  language,
}: {
  draft: Child;
  setDraft: (child: Child | undefined) => void;
  ageText: string;
  setAgeText: (value: string) => void;
  interest: string;
  setInterest: (value: string) => void;
  isNew: boolean;
  busy: boolean;
  onSave: () => void;
  tags: Tag[];
  language: Language;
}) {
  const topics = [
    ...new Set([
      'Animals',
      'Friendship',
      'Adventure',
      'Nature',
      'Bedtime',
      'Kindness',
      ...tags
        .map((t) => t.labels[language] ?? t.labels.en)
        .filter((t): t is string => !!t),
    ]),
  ];

  return (
    <View style={s.editor}>
      <Text style={s.heading}>
        {!isNew ? 'Edit child profile' : 'New child profile'}
      </Text>
      <Text style={s.label}>Nickname</Text>
      <TextInput
        accessibilityLabel="Child nickname"
        value={draft.name}
        maxLength={40}
        onChangeText={(name) => setDraft({ ...draft, name })}
        style={s.input}
      />
      <Text style={s.label}>Age</Text>
      <TextInput
        accessibilityLabel="Child age"
        value={ageText}
        keyboardType="number-pad"
        maxLength={2}
        onChangeText={setAgeText}
        style={[s.input, { maxWidth: 100 }]}
      />
      <Text style={s.label}>Choose an icon</Text>
      <View style={s.row}>
        {childIcons.map((icon) =>
          chip(icon, draft.icon === icon, () => setDraft({ ...draft, icon })),
        )}
      </View>
      <Text style={s.label}>Interests</Text>
      <View style={s.row}>
        {[...new Set([...topics, ...draft.interests])].map((topic) =>
          chip(topic, draft.interests.includes(topic), () =>
            setDraft({
              ...draft,
              interests: draft.interests.includes(topic)
                ? draft.interests.filter((t) => t !== topic)
                : [...draft.interests, topic].slice(0, 20),
            }),
          ),
        )}
      </View>
      <TextInput
        accessibilityLabel="Another interest"
        placeholder="Another interest"
        value={interest}
        maxLength={60}
        onChangeText={setInterest}
        style={s.input}
      />
      <Text style={s.label}>Preferred story language</Text>
      <View style={s.row}>
        {(Object.keys(languages) as Language[]).map((code) =>
          chip(languages[code], draft.language === code, () =>
            setDraft({ ...draft, language: code }),
          ),
        )}
      </View>
      <View style={s.row}>
        <Button disabled={busy} onPress={onSave}>
          Save child profile
        </Button>
        <Button quiet disabled={busy} onPress={() => setDraft(undefined)}>
          Cancel
        </Button>
      </View>
    </View>
  );
}
