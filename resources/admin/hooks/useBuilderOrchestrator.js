/**
 * useBuilderOrchestrator, Save / Publish / Delete API orchestration
 *
 * Extracts all side-effectful form lifecycle operations from FormBuilderInner:
 * - performSave (draft save, autosave, publish)
 * - handleSave, handleUnpublish, handlePublish, confirmPublish
 * - handleSaveAndClose, handleDelete
 * - handleDiscard, confirmDiscard
 * - Modal visibility states for delete / publish / discard confirmations
 */

import { useState, useRef, useCallback, useEffect } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import {
	apiPost,
	apiPut,
	apiDelete,
	isValidationError,
	isRateLimitError,
	isConflictError,
	getFieldErrors,
} from '../utils/api';
import { BUILDER_ACTIONS } from '../hooks/useBuilderReducer';
import { clearFormETag } from '../data/apiClient';
import { withOwnMetadata } from '../utils/schemaCopy';
import { describeSaveError } from '../utils/saveErrors';
import { unconfiguredCaptchaFields } from '../../shared/captchaReady';

/**
 * Payload for a save that the server refused because the form changed since
 * this tab loaded it.
 *
 * @param {Object}  body Response body of the refused request.
 * @param {boolean} auto Whether it was an autosave.
 * @return {Object} Reducer payload.
 */
function conflictPayload(body, auto) {
	const meta = body?.error?.meta ?? body?.data ?? {};
	return {
		error: {
			message: __(
				'This form was changed somewhere else after you opened it.',
				'subtleforms'
			),
			isConflict: true,
			currentETag: meta.current_etag,
			providedIfMatch: meta.provided_if_match,
			auto,
		},
	};
}

/**
 * @param {Object}   opts
 * @param {Object}   opts.builderState       Full FSM state from useBuilderReducer
 * @param {Function} opts.dispatch           useBuilderReducer dispatch
 * @param {number}   opts.formId             Route-level formId
 * @param {number}   opts.currentFormId      Resolved formId (may differ after create)
 * @param {Function} opts.setCurrentFormId   Setter for resolved formId
 * @param {Object}   opts.notices            { createSuccessNotice, createErrorNotice, removeNotice, SUCCESS_NOTICE_ID, ERROR_NOTICE_ID }
 * @param {Function} opts.onSaved            Callback after successful save
 * @param {Function} opts.navigate           react-router navigate
 * @param {Function} opts.forceAutosave      From useDraftAutosave
 * @param {boolean}  opts.hasValidationErrors From useBuilderValidation
 * @param {Function} opts.loadForm           From useBuilderBoot; reloads the form from the server
 */
export default function useBuilderOrchestrator({
	builderState,
	dispatch,
	formId,
	currentFormId,
	setCurrentFormId,
	notices,
	onSaved,
	navigate,
	hasValidationErrors,
	loadForm,
}) {
	const {
		draftSchema,
		formTitle: stateFormTitle,
		saving,
		autoSaving,
		formStatus,
		isDirty,
		hasUnpublishedChanges,
		conflictData,
	} = builderState;

	const {
		createSuccessNotice,
		createErrorNotice,
		createWarningNotice,
		removeNotice,
		SUCCESS_NOTICE_ID,
		ERROR_NOTICE_ID,
	} = notices;

	// ── Modal visibility ─────────────────────────────────────────────────
	const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
	const [showPublishConfirm, setShowPublishConfirm] = useState(false);
	const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
	// Open while a save is refused because the form changed elsewhere (#145).
	const [showConflict, setShowConflict] = useState(false);

	// ── Refs ─────────────────────────────────────────────────────────────
	const lastManualSaveRef = useRef({ targetStatus: null });
	const autoSaveTimeoutRef = useRef(null);

	// ── Cleanup ──────────────────────────────────────────────────────────
	useEffect(
		() => () => {
			if (autoSaveTimeoutRef.current) {
				clearTimeout(autoSaveTimeoutRef.current);
			}
		},
		[]
	);

	// ── performSave ──────────────────────────────────────────────────────
	const performSave = useCallback(
		async ({ auto = false, targetStatus = null, force = false } = {}) => {
			if (!draftSchema) {
				return;
			}

			if (saving || autoSaving) {
				return;
			}

			if (autoSaveTimeoutRef.current) {
				clearTimeout(autoSaveTimeoutRef.current);
				autoSaveTimeoutRef.current = null;
			}

			const resolvedFormId = currentFormId ?? formId;
			if (!resolvedFormId) {
				const message = __('Form identifier missing', 'subtleforms');

				dispatch({
					type: auto
						? BUILDER_ACTIONS.AUTOSAVE_ERROR
						: BUILDER_ACTIONS.PUBLISH_ERROR,
					payload: { error: message },
				});

				if (!auto) {
					removeNotice(SUCCESS_NOTICE_ID);
					createErrorNotice(message, {
						id: ERROR_NOTICE_ID,
						isDismissible: true,
						type: 'snackbar',
					});
				}
				return;
			}

			// Dispatch start actions
			if (auto) {
				dispatch({ type: BUILDER_ACTIONS.START_AUTOSAVE });
			} else if (targetStatus === 'published') {
				dispatch({ type: BUILDER_ACTIONS.START_PUBLISH });
			}

			if (!auto) {
				lastManualSaveRef.current = { targetStatus };
			}

			try {
				// Own copy of the schema before save
				const enrichedSchema =
					withOwnMetadata(draftSchema);

				// Guarantee metadata.title is always non-empty before persisting.
				// The server requires it when the form is published; setting it here
				// prevents a round-trip 422 caused by a title missing from the schema.
				if (!enrichedSchema.metadata) {
					enrichedSchema.metadata = {};
				}
				if (!enrichedSchema.metadata.title) {
					enrichedSchema.metadata.title = stateFormTitle || '';
				}

				const {
					ok,
					body,
					status: saveStatus,
				} = await apiPost(
					`/forms/${resolvedFormId}/schema`,
					{
						schema: enrichedSchema,
						activate: !auto,
					},
					// "Replace with my changes" sends the save without the
					// version check, once, and the response brings the new one.
					force ? { ifMatch: false } : {}
				);

				if (!ok) {
					// HTTP 422, Validation error
					if (isValidationError({ status: saveStatus })) {
						// Normalise across two API shapes:
						//   new: { error: { meta: { fields: [...] } } }
						//   old: { data: { errors: [...] } }  /  { errors: [...] }
						const rawValidationFields =
							body?.error?.meta?.fields ||
							body?.data?.errors?.fields ||
							body?.data?.errors ||
							body?.errors ||
							[];
						const maybeValidationErrors = Array.isArray(
							rawValidationFields
						)
							? rawValidationFields
							: [];
						const fieldErrs = {}; // kept for compat

						if (
							!auto &&
							maybeValidationErrors.length > 0
						) {
							dispatch({
								type: BUILDER_ACTIONS.PUBLISH_ERROR,
								payload: {
									error: {
										message: __(
											'Fix validation errors before publishing.',
											'subtleforms'
										),
										fields: fieldErrs,
										isValidationError: true,
									},
									validationErrors: Array.isArray(
										maybeValidationErrors
									)
										? maybeValidationErrors
										: [maybeValidationErrors],
								},
							});

							removeNotice(SUCCESS_NOTICE_ID);
							createErrorNotice(
								__(
									'Validation failed. Please fix the highlighted fields.',
									'subtleforms'
								),
								{
									id: ERROR_NOTICE_ID,
									isDismissible: true,
									type: 'snackbar',
									actions: [],
								}
							);
							return;
						}
					}

					// HTTP 429, Rate limit
					if (isRateLimitError({ status: saveStatus })) {
						const retryAfter =
							body?.data?.retry_after ||
							body?.retry_after ||
							60;

						dispatch({
							type: auto
								? BUILDER_ACTIONS.AUTOSAVE_ERROR
								: BUILDER_ACTIONS.PUBLISH_ERROR,
							payload: {
								error: {
									message: sprintf(
										__(
											'Rate limit exceeded. Please try again in %d seconds.',
											'subtleforms'
										),
										retryAfter
									),
									isRateLimited: true,
									retryAfter,
								},
							},
						});

						removeNotice(SUCCESS_NOTICE_ID);
						createErrorNotice(
							sprintf(
								__(
									'Too many requests. Please wait %d seconds before trying again.',
									'subtleforms'
								),
								retryAfter
							),
							{
								id: ERROR_NOTICE_ID,
								isDismissible: true,
								type: 'snackbar',
							}
						);
						return;
					}

					// HTTP 409, Conflict: another tab or user saved first. The
					// builder shows a modal asking to reload or replace (#145).
					if (isConflictError({ status: saveStatus })) {
						dispatch({
							type: auto
								? BUILDER_ACTIONS.AUTOSAVE_ERROR
								: BUILDER_ACTIONS.PUBLISH_ERROR,
							payload: conflictPayload(body, auto),
						});
						removeNotice(SUCCESS_NOTICE_ID);
						removeNotice(ERROR_NOTICE_ID);
						return;
					}

					// Name the setting that stopped the save (QA-03).
					throw new Error(describeSaveError(body, saveStatus, enrichedSchema));
				}

				// Update status if specified
				if (targetStatus && targetStatus !== formStatus) {
					const {
						ok: statusOk,
						body: statusBody,
						status: statusCode,
					} = await apiPut(
						`/forms/${resolvedFormId}`,
						{
							status: targetStatus,
						},
						force ? { ifMatch: false } : {}
					);

					if (!statusOk) {
						// HTTP 422
						if (
							isValidationError({ status: statusCode })
						) {
							// Normalise across two API shapes:
							//   new: { error: { meta: { fields: [...] } } }
							//   old: { data: { errors: [...] } }  /  { errors: [...] }
							const rawValidationFields =
								statusBody?.error?.meta?.fields ||
								statusBody?.data?.errors?.fields ||
								statusBody?.data?.errors ||
								statusBody?.errors ||
								[];
							const maybeValidationErrors = Array.isArray(
								rawValidationFields
							)
								? rawValidationFields
								: [];
							const fieldErrs = {}; // kept for compat

							if (
								targetStatus === 'published' &&
								maybeValidationErrors.length > 0
							) {
								dispatch({
									type: BUILDER_ACTIONS.PUBLISH_ERROR,
									payload: {
										error: {
											message: __(
												'Fix validation errors before publishing.',
												'subtleforms'
											),
											fields: fieldErrs,
											isValidationError: true,
										},
										validationErrors: Array.isArray(
											maybeValidationErrors
										)
											? maybeValidationErrors
											: [maybeValidationErrors],
									},
								});

								removeNotice(SUCCESS_NOTICE_ID);
								createErrorNotice(
									__(
										'Validation failed. Please fix the highlighted fields.',
										'subtleforms'
									),
									{
										id: ERROR_NOTICE_ID,
										isDismissible: true,
										type: 'snackbar',
									}
								);
								return;
							}
						}

						// HTTP 429
						if (
							isRateLimitError({ status: statusCode })
						) {
							const retryAfter =
								statusBody?.data?.retry_after ||
								statusBody?.retry_after ||
								60;

							dispatch({
								type: BUILDER_ACTIONS.PUBLISH_ERROR,
								payload: {
									error: {
										message: sprintf(
											__(
												'Rate limit exceeded. Please try again in %d seconds.',
												'subtleforms'
											),
											retryAfter
										),
										isRateLimited: true,
										retryAfter,
									},
								},
							});

							removeNotice(SUCCESS_NOTICE_ID);
							createErrorNotice(
								sprintf(
									__(
										'Too many requests. Please wait %d seconds.',
										'subtleforms'
									),
									retryAfter
								),
								{
									id: ERROR_NOTICE_ID,
									isDismissible: true,
									type: 'snackbar',
								}
							);
							return;
						}

						// HTTP 409
						if (
							isConflictError({ status: statusCode })
						) {
							dispatch({
								type: BUILDER_ACTIONS.PUBLISH_ERROR,
								payload: conflictPayload(statusBody, false),
							});
							removeNotice(SUCCESS_NOTICE_ID);
							removeNotice(ERROR_NOTICE_ID);
							return;
						}

						const errorMessage =
							statusBody?.error?.message ||
							statusBody?.message ||
							__(
								'Failed to update form status',
								'subtleforms'
							);
						throw new Error(errorMessage);
					}
				}

				setCurrentFormId(resolvedFormId);

				// Dispatch success
				if (targetStatus === 'published') {
					dispatch({
						type: BUILDER_ACTIONS.PUBLISH_SUCCESS,
					});
				} else if (auto) {
					dispatch({
						type: BUILDER_ACTIONS.AUTOSAVE_SUCCESS,
						payload: { stillDirty: false },
					});
				} else {
					dispatch({
						type: BUILDER_ACTIONS.AUTOSAVE_SUCCESS,
						payload: { stillDirty: false },
					});
				}

				const detail = {
					id: resolvedFormId,
					version: body?.version ?? null,
				};
				window.dispatchEvent(
					new CustomEvent('subtleforms:form-saved', { detail })
				);
				onSaved?.(detail);

				removeNotice(ERROR_NOTICE_ID);
				if (
					!auto &&
					targetStatus === 'published' &&
					createWarningNotice &&
					unconfiguredCaptchaFields(enrichedSchema.fields).length > 0
				) {
					// Published, but a CAPTCHA with no keys is skipped on the live
					// form. A warning, not an error: publishing is not blocked.
					createWarningNotice(
						__(
							'Published. The CAPTCHA field has no keys, so it is skipped until you add them in Settings, Security & privacy.',
							'subtleforms'
						),
						{
							id: SUCCESS_NOTICE_ID,
							isDismissible: true,
							type: 'snackbar',
							actions: [],
						}
					);
				} else if (!auto) {
					createSuccessNotice(
						targetStatus === 'published'
							? __('Form published', 'subtleforms')
							: __('Form saved', 'subtleforms'),
						{
							id: SUCCESS_NOTICE_ID,
							isDismissible: true,
							type: 'snackbar',
							actions: [],
						}
					);
				}
			} catch (err) {
				const message =
					err?.message ||
					__('Failed to save form', 'subtleforms');

				dispatch({
					type: auto
						? BUILDER_ACTIONS.AUTOSAVE_ERROR
						: BUILDER_ACTIONS.PUBLISH_ERROR,
					payload: { error: message },
				});

				if (!auto) {
					removeNotice(SUCCESS_NOTICE_ID);
					createErrorNotice(message, {
						id: ERROR_NOTICE_ID,
						isDismissible: true,
						type: 'snackbar',
						actions: [],
					});
				}
			}
		},
		[
			draftSchema,
			stateFormTitle,
			saving,
			autoSaving,
			currentFormId,
			formId,
			formStatus,
			dispatch,
			removeNotice,
			createSuccessNotice,
			createErrorNotice,
			createWarningNotice,
			onSaved,
			SUCCESS_NOTICE_ID,
			ERROR_NOTICE_ID,
			setCurrentFormId,
		]
	);

	// ── Convenience handlers ─────────────────────────────────────────────

	const handleSave = useCallback(() => {
		performSave({ auto: false });
	}, [performSave]);

	/**
	 * Take a published form off the site.
	 *
	 * Only the form's status changes: the schema, the draft and the undo
	 * history are all left alone, so re-publishing restores exactly what was
	 * live. This used to happen as a side effect of "Save Draft", which meant a
	 * routine save could unpublish a live form without saying so.
	 */
	const handleUnpublish = useCallback(async () => {
		if (!currentFormId || formStatus !== 'published') {
			return;
		}

		try {
			const { ok } = await apiPut(`/forms/${currentFormId}`, {
				status: 'draft',
			});

			if (!ok) {
				throw new Error(__('Failed to unpublish form', 'subtleforms'));
			}

			dispatch({ type: BUILDER_ACTIONS.UNPUBLISH_SUCCESS });

			removeNotice(ERROR_NOTICE_ID);
			createSuccessNotice(
				__(
					'Form unpublished. It is no longer visible on your site.',
					'subtleforms'
				),
				{ id: SUCCESS_NOTICE_ID, isDismissible: true, type: 'snackbar' }
			);
		} catch (err) {
			removeNotice(SUCCESS_NOTICE_ID);
			createErrorNotice(
				err.message || __('Failed to unpublish form', 'subtleforms'),
				{ id: ERROR_NOTICE_ID, isDismissible: true, type: 'snackbar' }
			);
		}
	}, [
		currentFormId,
		formStatus,
		dispatch,
		createSuccessNotice,
		createErrorNotice,
		removeNotice,
		SUCCESS_NOTICE_ID,
		ERROR_NOTICE_ID,
	]);

	/**
	 * Bug 3 fix: walk the field tree and return true when at least one
	 * non-container field exists (regular, multistep, and sectioned forms).
	 */
	function hasLeafFields(fields) {
		if (!Array.isArray(fields) || fields.length === 0) {
			return false;
		}
		const containerTypes = new Set(['step', 'section', 'column', 'row', 'fieldset']);
		for (const field of fields) {
			if (containerTypes.has(field.type)) {
				if (hasLeafFields(field.children || field.fields)) {
					return true;
				}
			} else {
				return true;
			}
		}
		return false;
	}

	const handlePublish = useCallback(() => {
		// ── Bug 3: client-side pre-publish validation ──────────────────
		const prePublishErrors = [];

		// Check both the schema metadata title and the UI form title.
		// They can diverge if the title was changed but not yet committed to the schema.
		const title = (
			(draftSchema?.metadata?.title || '') ||
			(stateFormTitle || '')
		).trim();
		if (!title) {
			prePublishErrors.push({
				path: 'metadata.title',
				message: __('Form title is required.', 'subtleforms'),
			});
		}

		if (!hasLeafFields(draftSchema?.fields)) {
			prePublishErrors.push({
				path: 'fields',
				message: __(
					'Form must contain at least one field before publishing.',
					'subtleforms'
				),
			});
		}

		if (prePublishErrors.length > 0) {
			dispatch({
				type: BUILDER_ACTIONS.PUBLISH_ERROR,
				payload: {
					error: {
						message: __(
							'Cannot publish: Fix validation errors.',
							'subtleforms'
						),
						isValidationError: true,
					},
					validationErrors: prePublishErrors,
				},
			});
			removeNotice(SUCCESS_NOTICE_ID);
			createErrorNotice(
				__('Cannot publish: Fix validation errors.', 'subtleforms'),
				{
					id: ERROR_NOTICE_ID,
					isDismissible: true,
					type: 'snackbar',
					actions: [],
				}
			);
			return;
		}
		// ── end pre-publish validation ──────────────────────────────────

		if (hasValidationErrors) {
			removeNotice(SUCCESS_NOTICE_ID);
			createErrorNotice(
				__(
					'Fix validation errors before publishing.',
					'subtleforms'
				),
				{
					id: ERROR_NOTICE_ID,
					isDismissible: true,
					type: 'snackbar',
					actions: [],
				}
			);
			return;
		}

		// The first Publish asks. Update on a form that is already live does not.
		if (formStatus !== 'published') {
			setShowPublishConfirm(true);
		} else {
			performSave({ auto: false, targetStatus: 'published' });
		}
	}, [
		createErrorNotice,
		dispatch,
		draftSchema,
		stateFormTitle,
		formStatus,
		isDirty,
		hasUnpublishedChanges,
		hasValidationErrors,
		performSave,
		removeNotice,
		SUCCESS_NOTICE_ID,
		ERROR_NOTICE_ID,
	]);

	const confirmPublish = useCallback(() => {
		setShowPublishConfirm(false);
		performSave({ auto: false, targetStatus: 'published' });
	}, [performSave]);

	const handleSaveAndClose = useCallback(async () => {
		if (!isDirty) {
			navigate('/forms');
			return;
		}

		try {
			await performSave({ auto: false });
			setTimeout(() => {
				navigate('/forms');
			}, 300);
		} catch (err) {
			// Error already handled in performSave
		}
	}, [isDirty, performSave, navigate]);

	const handleDelete = useCallback(async () => {
		if (!currentFormId) {
			return;
		}

		setShowDeleteConfirm(false);

		try {
			const isTrashed = formStatus === 'trash';
			const { ok } = await apiDelete(
				`/forms/${currentFormId}${isTrashed ? '?force=1' : ''}`
			);

			if (!ok) {
				throw new Error(
					__('Failed to delete form', 'subtleforms')
				);
			}

			// Clear autosave timer
			if (autoSaveTimeoutRef.current) {
				clearTimeout(autoSaveTimeoutRef.current);
				autoSaveTimeoutRef.current = null;
			}

			createSuccessNotice(
				isTrashed
					? __('Form permanently deleted', 'subtleforms')
					: __('Form moved to Trash', 'subtleforms'),
				{
					id: SUCCESS_NOTICE_ID,
					isDismissible: true,
					type: 'snackbar',
				}
			);

			navigate('/forms');
		} catch (err) {
			createErrorNotice(
				err?.message ||
				__('Failed to delete form', 'subtleforms'),
				{
					id: ERROR_NOTICE_ID,
					isDismissible: true,
					type: 'snackbar',
				}
			);
		}
	}, [
		currentFormId,
		formStatus,
		createSuccessNotice,
		createErrorNotice,
		SUCCESS_NOTICE_ID,
		ERROR_NOTICE_ID,
		navigate,
	]);

	const handleDiscard = useCallback(async () => {
		if (!isDirty && currentFormId) {
			try {
				await apiDelete(`/forms/${currentFormId}`);
			} catch (err) {
				console.error('Failed to delete draft form:', err);
			}
			navigate('/forms');
			return;
		}

		if (isDirty) {
			setShowDiscardConfirm(true);
		} else {
			navigate('/forms');
		}
	}, [isDirty, currentFormId, navigate]);

	const confirmDiscard = useCallback(async () => {
		setShowDiscardConfirm(false);

		if (autoSaveTimeoutRef.current) {
			clearTimeout(autoSaveTimeoutRef.current);
			autoSaveTimeoutRef.current = null;
		}

		if (currentFormId && !isDirty) {
			try {
				await apiDelete(`/forms/${currentFormId}`);
			} catch (err) {
				console.error('Failed to delete draft form:', err);
			}
		}

		navigate('/forms');
	}, [currentFormId, isDirty, navigate]);

	// ── Save conflict (#145) ─────────────────────────────────────────────
	// Every refused save writes a new conflictData, so the modal opens again
	// when the person tries to save after closing it. Answering clears it.
	useEffect(() => {
		setShowConflict(!!conflictData);
	}, [conflictData]);

	const closeConflict = useCallback(() => setShowConflict(false), []);

	// Writes the server refused in the current conflict, in the order they were
	// tried. "Replace with my changes" sends them again, "Reload latest
	// version" drops them with the rest of this tab's changes.
	const pendingWritesRef = useRef([]);

	// Rename the form. A refused rename opens the conflict modal like any
	// other refused save, and is kept so Replace can send it again.
	const putTitle = useCallback(
		async (title) => {
			const id = currentFormId ?? formId;
			if (!id) {
				return { ok: false, status: 0, conflict: false };
			}
			const result = await apiPut(`/forms/${id}`, { title });
			if (isConflictError({ status: result.status })) {
				pendingWritesRef.current = [
					...pendingWritesRef.current.filter((w) => w.type !== 'title'),
					{ type: 'title', title },
				];
				dispatch({
					type: BUILDER_ACTIONS.AUTOSAVE_ERROR,
					payload: conflictPayload(result.body, true),
				});
				return { ...result, conflict: true };
			}
			return { ...result, conflict: false };
		},
		[currentFormId, formId, dispatch]
	);

	// Throw this tab's changes away and open the version on the server.
	const reloadLatest = useCallback(() => {
		setShowConflict(false);
		pendingWritesRef.current = [];
		clearFormETag(currentFormId ?? formId);
		loadForm?.(true);
	}, [currentFormId, formId, loadForm]);

	// Send the same save again without the version check. The response brings
	// the form's new version, which the next save then sends.
	const replaceWithMine = useCallback(async () => {
		const auto = !!conflictData?.auto;
		setShowConflict(false);

		const pending = pendingWritesRef.current;
		pendingWritesRef.current = [];
		const id = currentFormId ?? formId;
		for (const write of pending) {
			if (write.type === 'title') {
				await apiPut(`/forms/${id}`, { title: write.title }, { ifMatch: false });
			}
		}

		return performSave({
			auto,
			targetStatus: auto ? null : lastManualSaveRef.current.targetStatus,
			force: true,
		});
	}, [conflictData, performSave, currentFormId, formId]);

	// ── Public API ───────────────────────────────────────────────────────
	return {
		showConflict,
		closeConflict,
		reloadLatest,
		replaceWithMine,
		putTitle,
		performSave,
		handleSave,
		handleUnpublish,
		handlePublish,
		confirmPublish,
		handleSaveAndClose,
		handleDelete,
		handleDiscard,
		confirmDiscard,
		showDeleteConfirm,
		setShowDeleteConfirm,
		showPublishConfirm,
		setShowPublishConfirm,
		showDiscardConfirm,
		setShowDiscardConfirm,
		lastManualSaveRef,
		autoSaveTimeoutRef,
	};
}
