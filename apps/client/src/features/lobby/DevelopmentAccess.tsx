import { Text, TextInput } from '../../Storybook';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { Channel } from '../../../../../packages/shared/src/index';
import { api } from '../../api';
import { Button, styles as s } from '../../components';
import { colors as c } from '../../theme';

export function useDevelopmentAccess(completed?: string) {
  const [development, setDevelopment] = useState(false),
    [devCountry, setDevCountry] = useState('US'),
    [devChannel, setDevChannel] = useState<Channel>('web'),
    [devPremium, setDevPremium] = useState(false);
  useEffect(() => {
    api
      .get<{ development: boolean; country: string; channel: Channel }>(
        '/config',
      )
      .then((config) => {
        setDevelopment(config.development);
        setDevCountry(config.country);
        setDevChannel(config.channel);
      })
      .catch(() => {});
  }, [completed]);

  return {
    development,
    devCountry,
    devChannel,
    devPremium,
    setDevCountry,
    setDevChannel,
    setDevPremium,
  };
}
export function DevelopmentAccess({
  settings,
  onChange,
  onError,
}: {
  settings: ReturnType<typeof useDevelopmentAccess>;
  onChange: () => void;
  onError: (message: string) => void;
}) {
  const {
    development,
    devCountry,
    devChannel,
    devPremium,
    setDevCountry,
    setDevChannel,
    setDevPremium,
  } = settings;
  return (
    <>
      {development && (
        <View
          style={{
            gap: 10,
            padding: 12,
            borderWidth: 1,
            borderColor: c.line,
            borderRadius: 12,
          }}
        >
          <Text style={s.cardTitle}>Development access test</Text>
          <Text style={s.small}>
            Local testing only · {devPremium ? 'Premium' : 'Free'}. Expires
            after 30 minutes or app restart. Disabled by the production server.
          </Text>
          <TextInput
            accessibilityLabel="Development country"
            value={devCountry}
            onChangeText={(v) => setDevCountry(v.toUpperCase())}
            maxLength={6}
            style={{
              padding: 12,
              borderWidth: 1,
              borderColor: c.line,
              borderRadius: 12,
            }}
          />
          <View style={s.row}>
            {(['web', 'mobile', 'unity'] as Channel[]).map((channel) => (
              <Button
                key={channel}
                quiet={channel !== devChannel}
                onPress={() => setDevChannel(channel)}
              >
                {channel}
              </Button>
            ))}
          </View>
          <View style={s.row}>
            {[false, true].map((premium) => (
              <Button
                key={String(premium)}
                quiet
                onPress={() => {
                  void api
                    .developmentSession({
                      premium,
                      country: devCountry,
                      channel: devChannel,
                    })
                    .then(() => {
                      setDevPremium(premium);
                      onChange();
                    })
                    .catch((e) => onError(String(e)));
                }}
              >
                {premium ? 'Test Premium' : 'Test Free'}
              </Button>
            ))}
          </View>
        </View>
      )}
    </>
  );
}
