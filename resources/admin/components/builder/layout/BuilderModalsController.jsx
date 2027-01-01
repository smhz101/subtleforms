/**
 * BuilderModalsController Component
 *
 * Pure UI component for managing all builder modals (confirmation, tour, preview).
 */

import { __ } from '@wordpress/i18n';
import ConfirmModal from '../../../ui/modals/ConfirmModal';
import BuilderTour from '../../BuilderTour';
import { FormPreviewModal } from '../../form-preview';

export default function BuilderModalsController({
  // Delete modal
  showDeleteConfirm,
  isTrashed = false,
  onCloseDeleteConfirm,
  onConfirmDelete,
  deleteNotices = [],

  // Publish modal
  showPublishConfirm,
  isPublished = false,
  onClosePublishConfirm,
  onConfirmPublish,

  // Discard modal
  showDiscardConfirm,
  onCloseDiscardConfirm,
  onConfirmSaveDraft,
  onConfirmDiscard,

  // Saved elsewhere since this tab opened the form (#145)
  showConflict = false,
  onCloseConflict,
  onReloadLatest,
  onReplaceWithMine,

  // Tour
  showTour,
  onCloseTour,
  onSkipTour,

  // Preview
  showPreview,
  draftSchema,
  formId = null,
  isDirty,
  onClosePreview,
}) {
  return (
    <>
      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
      <ConfirmModal
        onCancel={onCloseDeleteConfirm}
        notices={deleteNotices}
        title={isTrashed ? __('Delete form permanently', 'subtleforms') : __('Move Form to Trash', 'subtleforms')}
        message={
          isTrashed
            ? __(
                'Are you sure you want to permanently delete this form? This action cannot be undone.',
                'subtleforms'
              )
            : __(
                'Move this form to the Trash? You can restore it or delete it permanently from the Trash tab.',
                'subtleforms'
              )
        }
        onConfirm={onConfirmDelete}
        confirmLabel={isTrashed ? __('Delete permanently', 'subtleforms') : __('Move to Trash', 'subtleforms')}
        destructive
      />
      )}

      {/* Publish Confirmation Modal */}
      {showPublishConfirm && (
      <ConfirmModal
        onCancel={onClosePublishConfirm}
        title={
          isPublished
            ? __('Update live form', 'subtleforms')
            : __('Publish Form', 'subtleforms')
        }
        message={
          // A live form is already visible; the question is whether to push
          // the edits (2.2.1, bug 12).
          isPublished
            ? __('Push your changes live?', 'subtleforms')
            : __(
                'Publishing this form will make it visible on the frontend. Are you ready to publish?',
                'subtleforms'
              )
        }
        onConfirm={onConfirmPublish}
        confirmLabel={isPublished ? __('Update', 'subtleforms') : __('Publish', 'subtleforms')}
      />
      )}

      {/* Discard Changes Confirmation Modal */}
      {showDiscardConfirm && (
      <ConfirmModal
        onCancel={onCloseDiscardConfirm}
        title={__('You have unsaved changes', 'subtleforms')}
        message={__(
          'Your most recent edits have not reached the server yet. Save them as a draft before leaving, or discard them?',
          'subtleforms'
        )}
        onConfirm={onConfirmSaveDraft}
        confirmLabel={__('Save draft', 'subtleforms')}
        onSecondary={onConfirmDiscard}
        secondaryLabel={__('Discard Changes', 'subtleforms')}
        cancelLabel={__('Cancel', 'subtleforms')}
      />
      )}

      {/* Save conflict: the form was saved in another tab or browser */}
      {showConflict && (
      <ConfirmModal
        onCancel={onCloseConflict}
        title={__('This form changed somewhere else', 'subtleforms')}
        message={__(
          'Someone saved this form in another tab or browser after you opened it. Reload to get the latest version, or replace it with your changes.',
          'subtleforms'
        )}
        onConfirm={onReloadLatest}
        confirmLabel={__('Reload latest version', 'subtleforms')}
        onSecondary={onReplaceWithMine}
        secondaryLabel={__('Replace with my changes', 'subtleforms')}
        showCancel={false}
      />
      )}

      {/* Builder Tour */}
      {showTour && <BuilderTour onComplete={onCloseTour} onSkip={onSkipTour} />}

      {/* Form Preview Modal */}
      {showPreview && (
        <FormPreviewModal
          schema={draftSchema}
          formId={formId}
          isDirty={isDirty}
          onClose={onClosePreview}
        />
      )}
    </>
  );
}
