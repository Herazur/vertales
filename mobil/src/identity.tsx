import Constants from 'expo-constants';
import * as Apple from 'expo-apple-authentication';
import { randomUUID } from 'expo-crypto';
import {
  GoogleSignin,
  GoogleSigninButton,
  isSuccessResponse,
} from '@react-native-google-signin/google-signin';
import { Platform, View } from 'react-native';
import { useEffect, useState } from 'react';
import { act, useReader } from './store';
import type { Identity } from './model';
import { C, T } from './ui';

export function IdentityButtons({
  submit,
  deleting = false,
}: {
  submit: (proof: Identity) => Promise<void>;
  deleting?: boolean;
}) {
  const { data, busy } = useReader();
  const [apple, setApple] = useState(false);
  const iosClientId: string | undefined = Constants.expoConfig?.extra?.iosClient;
  const webClientId = data.ozellik?.google;
  useEffect(() => {
    if (Platform.OS === 'ios')
      void Apple.isAvailableAsync()
        .then(setApple)
        .catch(() => {});
  }, []);
  const providers = data.hesap?.saglayici;
  const showApple = apple && data.ozellik?.apple && (!deleting || providers?.apple);
  const showGoogle =
    webClientId &&
    (Platform.OS === 'android' || (iosClientId && data.ozellik?.apple)) &&
    (!deleting || providers?.google);
  if (!showApple && !showGoogle) return null;
  return (
    <View style={{ gap: 9 }}>
      <T color={C.muted} size={12}>
        {deleting
          ? 'Hesabı silmek için aynı kimlikle tekrar doğrula.'
          : 'İlk girişte yeni hesap için koşulları onaylaman gerekir.'}
      </T>
      {!!showApple && (
        <Apple.AppleAuthenticationButton
          buttonType={Apple.AppleAuthenticationButtonType.SIGN_IN}
          buttonStyle={Apple.AppleAuthenticationButtonStyle.WHITE}
          cornerRadius={13}
          style={{ height: 50 }}
          onPress={() =>
            act(async () => {
              const nonce = randomUUID();
              try {
                const r = await Apple.signInAsync({
                  nonce,
                  requestedScopes: [Apple.AppleAuthenticationScope.EMAIL],
                });
                if (!r.authorizationCode) throw Error('Apple doğrulaması tamamlanamadı.');
                await submit({ tur: 'apple', kod: r.authorizationCode, nonce });
              } catch (e) {
                if ((e as { code?: string }).code !== 'ERR_REQUEST_CANCELED') throw e;
              }
            })
          }
        />
      )}
      {!!showGoogle && (
        <GoogleSigninButton
          style={{ width: '100%', height: 54 }}
          disabled={busy}
          size={GoogleSigninButton.Size.Wide}
          color={GoogleSigninButton.Color.Light}
          onPress={() =>
            act(async () => {
              GoogleSignin.configure({ webClientId, iosClientId, offlineAccess: true });
              if (Platform.OS === 'android') await GoogleSignin.hasPlayServices();
              // Forget the SDK's last choice without revoking the user's Google grant.
              await GoogleSignin.signOut();
              const response = await GoogleSignin.signIn();
              if (!isSuccessResponse(response)) return;
              if (!response.data.serverAuthCode) throw Error('Google doğrulaması tamamlanamadı.');
              await submit({ tur: 'google', serverAuthCode: response.data.serverAuthCode });
            })
          }
        />
      )}
    </View>
  );
}
