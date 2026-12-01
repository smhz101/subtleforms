/**
 * Data Layer Index
 *
 * Central export point for all queries and mutations.
 */

// Query Keys
export { queryKeys } from './queryKeys';

// API Client
export { apiClient } from './apiClient';

// Queries
export {
  useForms,
  useAllForms,
  useFormTitles,
  useForm,
  useFormStatus,
} from './queries/forms';

export { useTemplates } from './queries/templates';

export {
  useSubmissions,
  useSubmission,
} from './queries/submissions';

export { useSettings } from './queries/settings';

export { useToolsForms, useLogList, useApiLog } from './queries/tools';

export { useDashboardStats } from './queries/dashboard';

export { useReport } from './queries/reports';

export { useExtensions } from './queries/extensions';

export { useSpamStats, useSpamProtection } from './queries/spam';
export { useSpamProtectionAction } from './mutations/spam';

export { useImportOffer } from './queries/importOffer';
export { useImportOfferAction } from './mutations/importOffer';

// Mutations
export {
  useCreateForm,
  useUpdateForm,
  useDeleteForm,
  useDuplicateForm,
  useUpdateFormStatus,
} from './mutations/forms';

export {
  useDeleteSubmission,
  useMarkSubmissionRead,
} from './mutations/submissions';

export { useUpdateSettings } from './mutations/settings';
