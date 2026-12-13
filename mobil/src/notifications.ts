import Constants from 'expo-constants';
import { AndroidImportance } from 'expo-notifications';
import * as N from 'expo-notifications';
import { Alert, Linking, Platform } from 'react-native';

N.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});
export class PermissionDenied extends Error {}
const daily = 'vertales-daily';
async function permission() {
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync('bolumler', {
      name: 'Yeni bölümler',
      importance: AndroidImportance.DEFAULT,
    });
    await N.setNotificationChannelAsync('okuma', {
      name: 'Okuma hatırlatıcısı',
      importance: AndroidImportance.DEFAULT,
    });
  }
  const allowed = (await N.getPermissionsAsync()).granted || (await N.requestPermissionsAsync()).granted;
  if (!allowed) {
    Alert.alert('Bildirim izni gerekli', 'Telefon ayarlarından Vertales bildirimlerine izin ver.', [
      { text: 'Kapat' },
      { text: 'Ayarlara git', onPress: () => void Linking.openSettings() },
    ]);
    throw new PermissionDenied();
  }
}
export const hasReminder = async () =>
  (await N.getAllScheduledNotificationsAsync()).some((x) => x.identifier === daily);
export async function reminder(on: boolean, hour = 20) {
  if (!on) return N.cancelScheduledNotificationAsync(daily);
  await permission();
  await N.scheduleNotificationAsync({
    identifier: daily,
    content: { title: 'Okuma vakti', body: 'Hikâyene kaldığın yerden devam et.', data: { daily: true } },
    trigger: { type: N.SchedulableTriggerInputTypes.DAILY, hour, minute: 0, channelId: 'okuma' },
  });
}
export async function pushToken(apns = false) {
  const projectId = Constants.easConfig?.projectId || Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId)
    throw Error('Yeni bölüm bildirimleri bu test sürümünde etkin değil. Günlük hatırlatıcıyı açabilirsin.');
  await permission();
  if (Platform.OS === 'android' && Constants.expoConfig?.extra?.firebase) {
    const device = await N.getDevicePushTokenAsync();
    return 'ExpFcm:' + device.data;
  }
  if (Platform.OS === 'ios' && apns) return 'ExpApns:' + (await N.getDevicePushTokenAsync()).data;
  if (Platform.OS === 'ios')
    throw Error('Yeni bölüm uyarıları henüz hazır değil. Günlük hatırlatıcıyı kullanabilirsin.');
  return (await N.getExpoPushTokenAsync({ projectId })).data;
}
export function watchDevice(apns: boolean, replace: (token: string) => void) {
  const prefix =
    Platform.OS === 'android' && Constants.expoConfig?.extra?.firebase
      ? 'ExpFcm:'
      : Platform.OS === 'ios' && apns
        ? 'ExpApns:'
        : null;
  if (!prefix) return;
  const sub = N.addPushTokenListener((device) => {
    if (device.type === Platform.OS) replace(prefix + device.data);
  });
  return () => sub.remove();
}
export function onNotification(open: (data: Record<string, unknown>) => void) {
  const handle = (res: N.NotificationResponse) => {
    open(res.notification.request.content.data ?? {});
    N.clearLastNotificationResponse();
  };
  const last = N.getLastNotificationResponse();
  if (last) handle(last);
  const sub = N.addNotificationResponseReceivedListener(handle);
  return () => sub.remove();
}
