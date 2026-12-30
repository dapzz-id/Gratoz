import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform } from 'react-native';

interface GratozNativeCacheModule {
  getCacheDir(): Promise<string>;
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<boolean>;
  removeItem(key: string): Promise<boolean>;
  clearPrefix(prefix: string): Promise<boolean>;
  clearAll(): Promise<boolean>;
}

const nativeCache =
  Platform.OS === 'android'
    ? (NativeModules.GratozCache as GratozNativeCacheModule | undefined)
    : undefined;

const STORAGE_FALLBACK_PREFIX = 'grz_dcache:';
const MAX_MEMORY_ENTRIES = 60;

export interface CacheEnvelope<T> {
  savedAt: number;
  ttlMs: number;
  maxStaleMs: number;
  data: T;
}

export interface CacheLookupResult<T> {
  data: T;
  fresh: boolean;
  savedAt: number;
}

const memoryHotCache = new Map<string, CacheEnvelope<unknown>>();

function setMemoryEntry<T>(key: string, envelope: CacheEnvelope<T>): void {
  if (memoryHotCache.has(key)) {
    memoryHotCache.delete(key);
  }
  memoryHotCache.set(key, envelope);
  if (memoryHotCache.size > MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryHotCache.keys().next().value;
    if (oldestKey) {
      memoryHotCache.delete(oldestKey);
    }
  }
}

export async function getAndroidCacheDirectoryPath(): Promise<string | null> {
  if (!nativeCache?.getCacheDir) return null;
  try {
    return await nativeCache.getCacheDir();
  } catch {
    return null;
  }
}

export async function readDiskCache<T>(key: string): Promise<CacheLookupResult<T> | null> {
  const now = Date.now();
  const mem = memoryHotCache.get(key) as CacheEnvelope<T> | undefined;
  if (mem) {
    const age = now - mem.savedAt;
    if (age <= mem.maxStaleMs) {
      return {
        data: mem.data,
        fresh: age <= mem.ttlMs,
        savedAt: mem.savedAt,
      };
    }
    memoryHotCache.delete(key);
  }

  let raw: string | null = null;
  try {
    if (nativeCache?.getItem) {
      raw = await nativeCache.getItem(key);
    } else {
      raw = await AsyncStorage.getItem(`${STORAGE_FALLBACK_PREFIX}${key}`);
    }
  } catch {
    return null;
  }

  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (!parsed || typeof parsed.savedAt !== 'number' || !('data' in parsed)) {
      return null;
    }
    const age = now - parsed.savedAt;
    if (age > parsed.maxStaleMs) {
      return null;
    }
    setMemoryEntry(key, parsed);
    return {
      data: parsed.data,
      fresh: age <= parsed.ttlMs,
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

export async function writeDiskCache<T>(
  key: string,
  data: T,
  ttlMs: number,
  maxStaleMs: number
): Promise<void> {
  const envelope: CacheEnvelope<T> = {
    savedAt: Date.now(),
    ttlMs,
    maxStaleMs,
    data,
  };
  setMemoryEntry(key, envelope);
  const serialized = JSON.stringify(envelope);

  try {
    if (nativeCache?.setItem) {
      await nativeCache.setItem(key, serialized);
    } else {
      await AsyncStorage.setItem(`${STORAGE_FALLBACK_PREFIX}${key}`, serialized);
    }
  } catch {
    // ignore disk cache write failures
  }
}

export async function invalidateDiskCachePrefix(prefix: string): Promise<void> {
  for (const key of Array.from(memoryHotCache.keys())) {
    if (key.includes(prefix)) {
      memoryHotCache.delete(key);
    }
  }
  try {
    if (nativeCache?.clearPrefix) {
      await nativeCache.clearPrefix(prefix);
    } else {
      const allKeys = await AsyncStorage.getAllKeys();
      const targets = allKeys.filter(
        (k) => k.startsWith(STORAGE_FALLBACK_PREFIX) && k.includes(prefix)
      );
      if (targets.length > 0) {
        await AsyncStorage.multiRemove(targets);
      }
    }
  } catch {
    // ignore cache clear errors
  }
}

export async function clearAllDiskCache(): Promise<void> {
  memoryHotCache.clear();
  try {
    if (nativeCache?.clearAll) {
      await nativeCache.clearAll();
    } else {
      const allKeys = await AsyncStorage.getAllKeys();
      const targets = allKeys.filter((k) => k.startsWith(STORAGE_FALLBACK_PREFIX));
      if (targets.length > 0) {
        await AsyncStorage.multiRemove(targets);
      }
    }
  } catch {
    // ignore cache clear errors
  }
}
