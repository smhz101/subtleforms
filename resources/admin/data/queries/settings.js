/**
 * Settings Queries
 *
 * TanStack Query hooks for settings data fetching.
 */

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../apiClient';
import { queryKeys } from '../queryKeys';

/**
 * The settings inside the `{ success, data }` answer. The cache keeps the whole
 * answer, because useSettingsState and the preload seed read it.
 */
const settingsOf = (response) => response?.data ?? response;

/**
 * Fetch general settings. `data` is the settings object itself.
 */
export function useSettings(options = {}) {
  return useQuery({
    queryKey: queryKeys.settings.general(),
    queryFn: () => apiClient.get('/settings'),
    select: settingsOf,
    ...options,
  });
}
