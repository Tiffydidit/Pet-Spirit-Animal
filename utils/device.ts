import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const DEVICE_ID_KEY = '@spirit_pal_device_id';

function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

export async function getDeviceId(): Promise<string> {
  try {
    const stored = await AsyncStorage.getItem(DEVICE_ID_KEY);
    if (stored) {
      return stored;
    }
    // Try to use a stable device identifier first
    const deviceId =
      Constants.deviceId ??
      Constants.expoConfig?.extra?.deviceId ??
      generateUUID();
    await AsyncStorage.setItem(DEVICE_ID_KEY, deviceId);
    console.log('[Device] Generated new device ID:', deviceId);
    return deviceId;
  } catch (e) {
    console.error('[Device] Failed to get/store device ID:', e);
    return generateUUID();
  }
}
