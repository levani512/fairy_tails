import { Text } from '../../Storybook';
import React from 'react';
import { View, Linking, Platform } from 'react-native';
import { parentBase, type Parent } from '../../family-store';
import { Button } from '../../components';
import { s } from './styles';

export function ParentAccount({
  parent,
  busy,
  loading,
  providers,
  onSync,
  onSignOut,
  onImport,
  setError,
}: {
  parent: Parent | null;
  busy: boolean;
  loading: boolean;
  providers: Record<'google' | 'apple', boolean>;
  onSync: () => void;
  onSignOut: () => void;
  onImport: () => void;
  setError: (error: string) => void;
}) {
  return (
    <View style={s.card}>
      <Text style={s.heading}>Parent account</Text>
      {parent ? (
        <>
          <Text style={s.body}>
            Signed in with {parent.provider === 'google' ? 'Google' : 'Apple'}
            {parent.email ? ` · ${parent.email}` : ''}
          </Text>
          <View style={s.row}>
            <Button
              disabled={busy}

              onPress={onSync}
            >
              Sync progress
            </Button>
            <Button
              quiet
              disabled={busy}

              onPress={onSignOut}
            >
              Sign out
            </Button>
            <Button
              quiet
              disabled={busy}

              onPress={onImport}
            >
              Copy device profiles to account
            </Button>
          </View>
        </>
      ) : (
        <>
          <Text style={s.body}>
            Sign in to keep your child profiles and quiz progress across
            devices. You can also use profiles on this device without an
            account.
          </Text>
          <View style={s.row}>
            {(['google', 'apple'] as const).map((provider) => (
              <Button
                key={provider}
                quiet
                disabled={loading || busy}
                onPress={() => {
                  if (!providers[provider]) {
                    setError(
                      `${provider === 'google' ? 'Google' : 'Apple'} sign-in is not configured yet. Profiles and progress still work on this device.`,
                    );
                    return;
                  }
                  if (Platform.OS !== 'web') {
                    setError(
                      'Account sign-in is currently available in the web version.',
                    );
                    return;
                  }
                  void Linking.openURL(`${parentBase()}/sign-in/${provider}`);
                }}
              >
                Continue with {provider === 'google' ? 'Google' : 'Apple'}
              </Button>
            ))}
          </View>
          {!loading && (!providers.google || !providers.apple) && (
            <Text style={s.muted}>
              Account sign-in will be available once provider setup is complete.
            </Text>
          )}
        </>
      )}
    </View>
  );
}
