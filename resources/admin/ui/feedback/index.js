/**
 * Feedback UI System
 */

export { default as useNotices } from './useNotices';
export { ErrorBoundary } from './ErrorBoundary';
export { ComponentErrorBoundary } from './ComponentErrorBoundary';
export { normalizeError, getUserFriendlyMessage } from './normalizeError';
export { default as LiveRegion, LiveRegionContainer, srOnlyClass } from './LiveRegion';
export {
  useLiveAnnounce,
  useAnnouncementQueue,
  announceNavigation,
  announceValidationErrors,
  announceLoading,
} from './useLiveAnnounce';
