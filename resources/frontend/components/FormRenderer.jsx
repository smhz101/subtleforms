import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from '@wordpress/element';
import { __, sprintf, _n } from '@wordpress/i18n';
import FieldRenderer from './FieldRenderer';
import StepNavigation from './StepNavigation';
import { getIn, setIn, deleteIn, flattenToPathMap } from '../utils/valuePaths';
import { collectLeafInputPaths, collectContainerKeys } from '../utils/schemaLeaves';
import { columnFields, flattenSchemaFields } from '../utils/columnFields';
import { collectDefaultValues } from '../utils/defaults';
import { computeValues } from '../../shared/extend';
import { computeLogicState, hiddenNodes, pickConfirmation } from '../../shared/conditions';
import {
  validateFields,
} from '../utils/fieldValidation';
import { warnOnce } from '../utils/warnOnce';
import { serverFieldErrors, fixFieldsSummary } from '../utils/serverErrors';
import { getFormClassNames } from '../utils/formStyles';
import { structuralType } from '../../shared/formType';
import { formFieldDefaults, formHasRequiredFields, requiredIndicatorMark } from '../../shared/fieldDisplay';
import { debug } from '../../shared/debug';
import { fieldConfig } from '../../shared/fieldConfig';
import { FormContext } from './fields/contexts';
import { claimInstance, releaseInstance } from '../utils/formInstance';
import { draftKeeper, clearDraft } from '../utils/useFormDraft';
import { revealField } from '../utils/revealField';
import { useFormListeners, notifySubmitted, runInitializers, hasInitializers, formListeners } from '../utils/formExtensions';
import { getFormWrappers, getSlotItems } from '../../shared/extend';
import { lazyField, loadFieldsFor, fieldsReadyFor } from './fields/lazyFields';
import { readInlineFormData } from '../utils/inlineData';
import {
  formAppearanceStyle,
  formAppearanceClasses,
  buttonThemeClass,
  getPreset,
  formScopeClass,
} from '../../shared/appearance';

import { restFetch, restUrl, restNonce } from '../utils/restFetch';
import { createSpamTokenSource } from '../utils/spamToken';
import useTimeTrapHold from '../utils/useTimeTrapHold';
import { fillConfirmation, fieldTypesOf } from '../../shared/confirmationTags';
import { messageParagraphs } from '../../shared/safeLinks';
import ConfirmationText from './ConfirmationText';
import { classicFieldInputs } from '../utils/classicFields';
import { classicOutcome, forgetClassicToken } from '../utils/classicResult';
import { announceSubmitted } from '../utils/submitted';

/**
 * Whether a submitted value counts as missing.
 *
 * Numeric zero is a real answer: a range slider at a minimum of 0, an NPS score
 * of 0, a number field holding 0. A plain falsy test rejects all three and makes
 * the lowest option on those fields impossible to submit.
 *
 * An unchecked checkbox stays "empty", a required checkbox means it must be
 * ticked, so `false` is genuinely missing there.
 */
export const isEmptyValue = ( value ) =>
  value === undefined ||
  value === null ||
  value === '' ||
  value === false ||
  ( Array.isArray( value ) && value.length === 0 );

/** Shown while the conversational layout downloads (builder preview only). */
function ConversationalLoading() {
  return null;
}

// One question at a time is its own download (2.6.0).
// Items add-ons put next to Submit and Next: its own download, fetched only when one is registered (2.14.0).
const FormActions = lazyField('actions', 'default', () => null);
// Items under the confirmation message: fetched only when one is registered (2.15.0).
const ConfirmationAfter = lazyField('confirmation', 'default', () => null);
const hasConfirmationItems = () => getSlotItems('form.confirmation.after').length > 0;
const ConversationalFormRenderer = lazyField('conversational', 'default', ConversationalLoading);

export default function FormRenderer({
  formId,
  preloadedSchema = null,
  preloadedSpamToken = '',
  preloadedSpamMinSeconds = 0,
  preview = false,
  onSubmit: customOnSubmit = null,
  blockOptions = null,
}) {
  // The data the server printed into the page, when it did (2.6.1): the form
  // is drawn from it without a request. Read once; a form handed its schema
  // (the builder preview) never uses it.
  const [inline] = useState(() => (preloadedSchema ? null : readInlineFormData(formId)));
  const [loading, setLoading] = useState(
    !preloadedSchema && !(inline && fieldsReadyFor(inline.schema))
  );
  const [schema, setSchema] = useState(preloadedSchema || inline?.schema || null);
  // Server-signed load time for the spam time trap (FF-11, FF-12).
  const [spamToken, setSpamToken] = useState(preloadedSpamToken || inline?.spamToken || '');
  // The time trap's minimum in seconds, 0 when the form has none (issue 126).
  const [spamMinSeconds, setSpamMinSeconds] = useState(
    Number(preloadedSpamMinSeconds || inline?.spamMinSeconds) || 0
  );
  // Holds a fast submit until the time trap's minimum has passed (issue 126).
  const waitForMinimum = useTimeTrapHold(spamMinSeconds);
  const [error, setError] = useState(null);
  const [values, setValues] = useState({});
  const [submitting, setSubmitting] = useState(false);
  // True once a form with AJAX off has been handed to the browser to post.
  const classicPostedRef = useRef(false);
  const [submitError, setSubmitError] = useState(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  // Entry id and answers of the last inline confirmation, for form.confirmation.after.
  const [sent, setSent] = useState(null);
  // What the visitor sees after submitting (2.0 per-form confirmation).
  const [confirmationView, setConfirmationView] = useState(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  // A plain-text notice above the form: from an initializer or a form.actions item (2.14.0).
  const [notice, setNotice] = useState('');
  // True while add-on initializers (registerFormInitializer) may still prefill the form.
  const [initPending, setInitPending] = useState(() => !preview && hasInitializers());
  const [validationErrors, setValidationErrors] = useState({});
  // "Please fix the N highlighted fields." shown above the form while any
  // field (client or server checked) has an error (bug 2).
  const [errorSummary, setErrorSummary] = useState('');
  const [isSubmitIntentional, setIsSubmitIntentional] = useState(false);
  const [liveMessage, setLiveMessage] = useState('');
  const liveRegionRef = useRef(null);
  // Root of the rendered form, used to scope "focus first invalid input" to
  // THIS form only, document.querySelector would jump across forms when two
  // forms share a page (A2/P1-5).
  const formRootRef = useRef(null);
  // Trades the page ticket for this visitor's submit token (spamToken.js).
  const spamTokens = useMemo(() => createSpamTokenSource(formId), [formId]);
  const primeSpamToken = useCallback(() => spamTokens.prime(spamToken), [spamTokens, spamToken]);
  // Random per mount: a name like "website" invites autofill (bug 16). The
  // value is still sent to the server as website_url.
  const honeypotSuffix = useMemo(
    () => Math.random().toString(36).slice(2, 10),
    []
  );
  const honeypotName = `sf_hp_${honeypotSuffix}`;
  // Which copy of this form is on the page: 1 for the first, 2 for the next.
  // The first render always uses copy 1 (the plain ids). A layout effect then
  // claims the real number and, for a later copy, renders again before the
  // browser paints. React runs the cleanup of a removed copy before the layout
  // effects of a new one in the same commit, so a copy swapped for a fresh mount
  // of the same form gets 1 again. The builder canvas and Preview show one copy
  // and are drawn again on edits, so they never claim a number (formInstance.js).
  const [instance, setInstance] = useState(1);
  // True once the number above is the real one (initializers need it).
  const [claimed, setClaimed] = useState(false);
  useLayoutEffect(() => {
    if (preview) return undefined;
    const n = claimInstance(formId);
    setInstance(n);
    setClaimed(true);
    return () => releaseInstance(formId, n);
  }, [formId, preview]);
  const honeypotId = `subtleforms-hp-${formId}-${honeypotSuffix}`;

  // Load schema (skip if preloaded)
  useEffect(() => {
    if (preloadedSchema) {
      // Keep the builder preview live: the schema prop changes on every edit
      // (appearance, fields, settings), and useState only read it once.
      // Field code still downloading shows a loading line in its place.
      loadFieldsFor(preloadedSchema);
      setSchema(preloadedSchema);
      setLoading(false);
      return;
    }

    // Printed by the server: no request. Wait for the field code first when
    // it is not here yet, so the whole form appears at once.
    if (inline) {
      let active = true;
      loadFieldsFor(inline.schema).then(() => {
        if (active) {
          setLoading(false);
        }
      });
      return () => {
        active = false;
      };
    }

    let active = true;
    restFetch(`/forms/${formId}/schema`)
      .then((res) => res.json())
      .then((data) => {
        // API wraps responses in { data: ... }, but fall back to root-level schema for compatibility
        const schemaPayload = data?.data?.schema ?? data?.schema ?? null;
        // Fetch the code of this form's heavier fields before drawing it, so
        // the whole form appears at once (2.6.0). Usually it is already here:
        // the page asked for it while the schema was on its way.
        return (schemaPayload ? loadFieldsFor(schemaPayload) : Promise.resolve()).then(() => {
          if (!active) {
            return;
          }
          setSpamToken(data?.data?.spam_token || '');
          setSpamMinSeconds(Number(data?.data?.spam_min_seconds) || 0);
          if (schemaPayload) {
            setSchema(schemaPayload);
          } else {
            setError(__('Failed to load form.', 'subtleforms'));
          }
          setLoading(false);
        });
      })
      .catch((err) => {
        if (!active) {
          return;
        }
        setError(__('Failed to load form.', 'subtleforms'));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [formId, preloadedSchema, inline]);

  // Prefill field values from the block's "Field Values" option (one
  // key=value pair per line). Runs once on mount. This hook MUST stay above
  // any conditional return, React requires hooks to run in the same order
  // on every render, and an early `return` here would skip it and trigger
  // React error #310 ("Rendered more hooks than during the previous render").
  useEffect(() => {
    if (!blockOptions?.fieldValues) {
      return;
    }
    const prefilled = {};
    blockOptions.fieldValues
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .forEach((line) => {
        const eq = line.indexOf('=');
        if (eq > 0) {
          const key = line.slice(0, eq).trim();
          const val = line.slice(eq + 1).trim();
          if (key) {
            prefilled[key] = val;
          }
        }
      });
    if (Object.keys(prefilled).length > 0) {
      setValues((prev) => ({ ...prefilled, ...prev }));
    }
    // Intentionally mount-only: prefill should not wipe user edits on re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tell the page the form was sent (add-ons listen for it).
  useEffect(() => {
    if (submitSuccess && !preview) {
      announceSubmitted(formId);
    }
  }, [submitSuccess, preview, formId]);

  // Extract steps from schema
  // Detect form type from metadata
  // The structure decides between Standard and Multi-step (2.3.2).
  const formType = useMemo(() => structuralType(schema || {}), [schema]);

  // Form-level defaults for label visibility, help text placement and
  // messages (2.3.2).
  const fieldDefaults = useMemo(() => formFieldDefaults(schema?.metadata), [schema?.metadata]);

  const isMultistep = formType === 'multi-step';
  const isConversational = formType === 'conversational';

  const steps = useMemo(() => {
    if (!schema?.fields) return [];

    // First check if there are explicit step fields
    const stepFields = schema.fields.filter((f) => f.type === 'step');
    if (stepFields.length > 0) {
      return stepFields;
    }

    // If form is marked as multistep but has no step fields,
    // treat field groups or sections as steps
    if (isMultistep) {
      const fieldGroups = schema.fields.filter(
        (f) => f.type === 'fieldGroup' || f.type === 'section'
      );
      if (fieldGroups.length > 0) {
        return fieldGroups;
      }
      // If no field groups either, create a single step with all fields
      return [
        {
          type: 'step',
          id: 'step-1',
          config: { label: schema.metadata?.title || 'Form' },
          fields: schema.fields,
        },
      ];
    }

    return [];
  }, [schema, isMultistep]);

  const hasSteps = steps.length > 0;
  const currentStep = hasSteps ? steps[currentStepIndex] : null;
  // Steps are saved flat or with settings under `config` (FA-21).
  const currentStepConfig = fieldConfig(currentStep);

  // Multi-step forms keep answers and step across a reload (issue 139).
  const draft = {
    enabled: !preview && hasSteps && !isConversational && !submitSuccess,
    formId,
    instance,
    schema,
    values,
    step: currentStepIndex,
    stepCount: steps.length,
    setValues,
    setStep: setCurrentStepIndex,
  };

  // Add-ons can prefill the form before it is first drawn (2.14.0).
  useEffect(() => {
    if (!initPending || loading || !schema || !claimed) return undefined;
    if (isConversational) {
      setInitPending(false);
      return undefined;
    }
    let active = true;
    const on = (set) => (v) => active && set(v);
    runInitializers(
      { formId, instanceId: instance, url: window.location.href },
      schema,
      steps.length,
      { setValues: on(setValues), setStep: on(setCurrentStepIndex), setNotice: on(setNotice) }
    ).then(() => active && setInitPending(false));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initPending, loading, schema, claimed]);

  const valuesRef = useRef(values);
  valuesRef.current = values;
  const rawValues = useCallback(() => valuesRef.current, []);

  // Get fields to render
  const fieldsToRender = useMemo(() => {
    if (!schema?.fields) return [];

    if (hasSteps && currentStep) {
      // Show current step's children (or fields for backward compat)
      // Check length because empty array is truthy
      const children =
        currentStep.children?.length > 0 ? currentStep.children : null;
      const fields = currentStep.fields?.length > 0 ? currentStep.fields : null;
      return children || fields || [];
    }

    // Show all non-step fields
    return schema.fields.filter((f) => f.type !== 'step');
  }, [schema, currentStep, hasSteps]);

  // Flatten all fields for conditional logic
  const allFields = useMemo(() => {
    if (!schema?.fields) return [];

    return flattenSchemaFields(schema.fields);
  }, [schema]);

  // Default values (2.0): applied once the schema is known, never over
  // anything the visitor or a prefill has already set.
  const defaultValues = useMemo(
    () => collectDefaultValues(schema?.fields || []),
    [schema]
  );
  useEffect(() => {
    if (Object.keys(defaultValues).length > 0) {
      setValues((prev) => ({ ...defaultValues, ...prev }));
    }
  }, [defaultValues]);

  // Computed fields that add-ons register (Calculation) are worked out
  // whenever an answer changes. The server recomputes them on submit, so
  // this is display only.
  useEffect(() => {
    setValues((prev) => computeValues(allFields, prev));
  }, [values, allFields]);

  // True layout/container types, fields that group other fields but carry no
  // value of their own. Writes to their key are always ignored.
  //
  // Composite INPUT fields (name_group, address_group, address, checkbox_grid,
  // …) also have children, but they DO carry a value (an object) at their root
  // key, their renderers call onChange with an object that must be written.
  // Treating "has children" as "is a container" (the old logic) wrongly added
  // name_group's key here, so every keystroke into First/Last Name was silently
  // dropped (the value object was rejected as a "container write"). Only true
  // layout types belong in this set. See utils/schemaLeaves.js (Part A1).
  const containerPaths = useMemo(
    () => collectContainerKeys(schema?.fields || []),
    [schema]
  );

  const leafPaths = useMemo(() => {
    const paths = collectLeafInputPaths(schema?.fields || []);

    debug('[SubtleForms] Leaf Paths Calculation:', {
      schemaFields: schema?.fields,
      schemaFieldsCount: (schema?.fields || []).length,
      hasSteps: hasSteps,
      stepsCount: steps.length,
      calculatedPaths: paths,
      pathsCount: paths.length,
    });

    // Dev-only: detect duplicates.
    const seen = new Set();
    const dupes = new Set();
    paths.forEach((p) => {
      if (seen.has(p)) {
        dupes.add(p);
      }
      seen.add(p);
    });

    if (dupes.size > 0) {
      warnOnce(
        `subtleforms:duplicate-leaf-paths:${Array.from(dupes).join(',')}`,
        '[SubtleForms] Duplicate field paths detected in schema (leaf keys must be unique):',
        Array.from(dupes)
      );
    }

    return paths;
  }, [schema]);

  // Conditional logic (2.1): one evaluator shared with the server
  // (shared/conditions.js mirrors src/Engine/ConditionalLogic.php). Fields in
  // a skipped step count as hidden, and hidden answers never count.
  const logicState = useMemo(
    () => computeLogicState(schema || {}, values),
    [schema, values]
  );
  const hiddenFields = useMemo(
    () => new Set(logicState.hidden_fields),
    [logicState]
  );
  const hiddenSteps = useMemo(
    () => new Set(logicState.hidden_steps),
    [logicState]
  );
  const stepKeyOf = (step) =>
    step?.key || step?.config?.key || step?.id || '';
  const isStepVisible = useCallback(
    (index) => {
      const step = steps[index];
      return !!step && !hiddenSteps.has(stepKeyOf(step));
    },
    [steps, hiddenSteps]
  );
  const nextVisibleStep = useCallback(
    (from) => {
      for (let i = from + 1; i < steps.length; i++) {
        if (isStepVisible(i)) return i;
      }
      return -1;
    },
    [steps, isStepVisible]
  );
  const prevVisibleStep = useCallback(
    (from) => {
      for (let i = from - 1; i >= 0; i--) {
        if (isStepVisible(i)) return i;
      }
      return -1;
    },
    [isStepVisible]
  );

  // Handle field change
  const handleChange = useCallback(
    (path, value) => {
      if (typeof path !== 'string' || !path.trim()) {
        warnOnce(
          'subtleforms:missing-field-path',
          '[SubtleForms] Field attempted to write without a path. Ignoring update.'
        );
        return;
      }

      if (containerPaths.has(path)) {
        warnOnce(
          `subtleforms:container-write:${path}`,
          '[SubtleForms] Container field attempted to write a value. This is a bug; ignoring update.',
          { path }
        );
        return;
      }

      setValues((prev) => {
        const newValues = setIn(prev, path, value);
        debug('[SubtleForms] Value Update:', {
          path: path,
          value: value,
          previousValues: prev,
          newValues: newValues,
          currentStepIndex: currentStepIndex,
        });
        return newValues;
      });

      // Clear validation error for this field
      setValidationErrors((prev) => {
        if (!prev || typeof prev !== 'object') {
          return prev;
        }
        if (!prev[path]) {
          return prev;
        }
        const next = { ...prev };
        delete next[path];
        if (Object.keys(next).length === 0) {
          setErrorSummary('');
        }
        return next;
      });
    },
    [containerPaths]
  );

  // Move focus to the first invalid input, scoped to this form's root element
  // so two forms on one page don't steal focus from each other (A2/P1-5).
  const focusFirstInvalid = useCallback((errorCount = 0) => {
    if (errorCount > 0 && fieldDefaults.validationSummary !== false) {
      const summary = fixFieldsSummary(errorCount);
      // One announcement: the visible summary below (role alert). The field
      // errors themselves are not live regions.
      setErrorSummary(summary);
    } else if (errorCount === 0 || fieldDefaults.validationSummary === false) {
      setErrorSummary('');
    }
    // Two frames: the error state has to render before aria-invalid exists.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const root = formRootRef.current;
        if (!root) return;
        const firstErrorInput = root.querySelector(
          'input[aria-invalid="true"], select[aria-invalid="true"], textarea[aria-invalid="true"], [role="textbox"][aria-invalid="true"], [aria-invalid="true"]'
        );
        let target = firstErrorInput;
        // A radio or checkbox group marks the group; focus its first input.
        if (target && !/^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName) && target.getAttribute('role') !== 'textbox') {
          target = target.querySelector('input, select, textarea, [tabindex]') || target;
        }
        if (target && typeof target.focus === 'function') {
          // A field in a closed tab or section cannot take focus: open the
          // panels around it first and wait a frame (Tabs and Accordion).
          revealField(target).then(() => {
            target.focus();
            if (typeof target.scrollIntoView === 'function') {
              const reduce = typeof window.matchMedia === 'function'
                && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
              target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
            }
          });
        }
      })
    );
  }, [fieldDefaults]);

  // Validate current step
  const validateStep = useCallback(() => {
    const fieldsOnCurrentStep =
      hasSteps && currentStep
        ? (currentStep.children?.length > 0
            ? currentStep.children
            : currentStep.fields) || []
        : fieldsToRender;

    const errors = validateFields(fieldsOnCurrentStep, values, hiddenFields, fieldDefaults);

    setValidationErrors(errors);
    const count = Object.keys(errors).length;
    if (count > 0) {
      focusFirstInvalid(count);
    } else {
      setErrorSummary('');
    }
    return count === 0;
  }, [hasSteps, currentStep, fieldsToRender, hiddenFields, values, focusFirstInvalid, fieldDefaults]);

  // Handle step navigation
  // IMPORTANT: Step navigation NEVER triggers submission
  // This is intentional to prevent accidental form submission
  // Upload fields that have a file on its way; submit waits for them.
  const uploads = useRef(new Set()).current;
  const handleNextStep = useCallback(() => {
    debug('[SubtleForms] Next Step:', {
      currentStepIndex: currentStepIndex,
      currentValues: values,
      valuesKeys: Object.keys(values),
    });

    // A step change would unmount the upload field and cancel its upload.
    if (uploads.size > 0) {
      setSubmitError(__('Wait for your files to finish uploading.', 'subtleforms'));
      return;
    }

    if (!validateStep()) {
      return;
    }

    // Only advance to next step, never submit. Steps whose conditions fail
    // are skipped (2.1).
    const next = nextVisibleStep(currentStepIndex);
    if (next !== -1) {
      setCurrentStepIndex(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // DEFENSIVE: Explicitly do NOT call handleSubmit here
    // Multi-step forms should only submit when user clicks Submit button
  }, [currentStepIndex, steps, validateStep, values, nextVisibleStep]);


  const handlePrevStep = useCallback(() => {
    debug('[SubtleForms] Prev Step:', {
      currentStepIndex: currentStepIndex,
      currentValues: values,
      valuesKeys: Object.keys(values),
    });

    const prev = prevVisibleStep(currentStepIndex);
    if (prev !== -1) {
      setCurrentStepIndex(prev);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [currentStepIndex, values, prevVisibleStep]);

  // ── Form wrappers (add-ons) ─────────────────────────────────────────────
  // An add-on may wrap the form (see registerFormWrapper): it reads the
  // answers, checks or adds to them before they are sent and may name the
  // submit button. Without one the form is exactly the plain form.
  const formWrappers = useMemo(() => getFormWrappers(), []);
  const beforeSubmitRef = useRef(new Set());
  const [wrapperSubmitLabel, setWrapperSubmitLabel] = useState(null);
  const [submitCount, setSubmitCount] = useState(0);
  const onBeforeSubmit = useCallback((fn) => {
    if (typeof fn !== 'function') return () => {};
    beforeSubmitRef.current.add(fn);
    return () => beforeSubmitRef.current.delete(fn);
  }, []);
  const setSubmitLabel = useCallback((label) => {
    setWrapperSubmitLabel(typeof label === 'string' && label.trim() ? label : null);
  }, []);
  // The nodes logic hides, including fields without a key and everything in
  // a skipped step. Worked out only when an add-on wraps the form.
  const wrapperHiddenNodes = useMemo(
    () => (formWrappers.length ? hiddenNodes(schema || {}, values).nodes : new Set()),
    [formWrappers, schema, values]
  );
  const wrapperForm = useMemo(
    () => ({
      formId,
      preview,
      schema,
      fields: allFields,
      values,
      hidden: hiddenFields,
      hiddenNodes: wrapperHiddenNodes,
      submitCount,
      onBeforeSubmit,
      setSubmitLabel,
    }),
    [formId, preview, schema, allFields, values, hiddenFields, wrapperHiddenNodes, submitCount, onBeforeSubmit, setSubmitLabel]
  );

  // Form details for fields that talk to the server (uploads).
  // The tab or section each Tabs and Accordion has open, kept here so it
  // survives a step change (their fields are drawn again then).
  const panelState = useRef(new Map()).current;
  const formContext = useMemo(
    () => ({ formId, preview, fieldDefaults, panelState, instance, uploads }),
    [formId, preview, fieldDefaults, panelState, instance, uploads]
  );

  // On a multi-step form, show the first step that has a field in error.
  const goToStepWithError = useCallback(
    (errors) => {
      if (!hasSteps) return;
      // Errors inside a Repeater group (`items.0.qty`) belong to `items`.
      const keys = new Set(
        Object.keys(errors || {}).flatMap((k) => [k, k.split('.')[0]])
      );
      const stepHasError = (nodes) =>
        (nodes || []).some((n) => {
          const k = n?.config?.key || n?.key;
          if (k && keys.has(k)) return true;
          return (
            stepHasError(n?.children) ||
            stepHasError(n?.fields) ||
            (Array.isArray(n?.columns) && n.columns.some((c) => stepHasError(columnFields(c))))
          );
        });
      const index = steps.findIndex((step) => stepHasError(step.children || step.fields));
      if (index !== -1 && index !== currentStepIndex) {
        setCurrentStepIndex(index);
      }
    },
    [hasSteps, steps, currentStepIndex]
  );

  // Handle form submission
  // SUBMISSION GUARD: Only submit when explicitly requested via Submit button
  const handleSubmitOnce = useCallback(
    async (e) => {
      e.preventDefault();

      // GUARD: Prevent accidental submission from navigation or other sources
      if (!isSubmitIntentional && hasSteps) {
        console.warn(
          '[SubtleForms] Submission blocked: Not triggered by Submit button'
        );
        return;
      }

      // Reset intent flag after checking
      if (isSubmitIntentional) {
        setIsSubmitIntentional(false);
      }

      if (uploads.size > 0) {
        setSubmitError(__('Wait for your files to finish uploading.', 'subtleforms'));
        return;
      }

      // For submission, validate all required fields across all steps, not just current step
      const allFieldsToCheck = hasSteps
        ? steps.flatMap((step) => step.children || step.fields || [])
        : fieldsToRender;
      const clientErrors = validateFields(allFieldsToCheck, values, hiddenFields, fieldDefaults);
      setValidationErrors(clientErrors);

      if (Object.keys(clientErrors).length > 0) {
        // Focus first errored field for keyboard/screen reader users, scoped
        // to this form's root so two forms on one page never steal focus
        // from each other (A2/P1-5).
        goToStepWithError(clientErrors);
        focusFirstInvalid(Object.keys(clientErrors).length);
        return;
      }

      // Preview uses this same submit. A form that has never been saved has
      // no id, so there is nothing to attach the entry to.
      if (preview && !Number(formId)) {
        setSubmitError(
          __('Save the form first, then submit the preview.', 'subtleforms')
        );
        return;
      }

      setSubmitting(true);
      setSubmitError(null);
      setErrorSummary('');

      // The server drops a submit that comes before the time trap's minimum
      // and still answers "Thank you", so a fast visitor (autofill) would lose
      // the entry. Hold the send until the minimum has passed; the button
      // already shows its sending state (issue 126).
      if (!(await waitForMinimum())) {
        return;
      }

      // Handle reCAPTCHA v3 if present
      const recaptchaV3Input = document.querySelector(
        '.subtleforms-recaptcha-v3'
      );
      if (recaptchaV3Input && window.grecaptcha && window.grecaptcha.execute) {
        try {
          const siteKey = recaptchaV3Input.getAttribute('data-sitekey');
          debug(
            '[SubtleForms] Executing reCAPTCHA v3 with site key:',
            siteKey
          );

          // Execute reCAPTCHA v3 to get token
          const token = await window.grecaptcha.execute(siteKey, {
            action: 'submit',
          });
          debug(
            '[SubtleForms] reCAPTCHA v3 token obtained:',
            token ? 'YES' : 'NO'
          );

          // Set the token in the hidden input
          recaptchaV3Input.value = token;
        } catch (error) {
          console.error('[SubtleForms] reCAPTCHA v3 execution failed:', error);
          setSubmitError(
            __('CAPTCHA verification failed. Please try again.', 'subtleforms')
          );
          setSubmitting(false);
          return;
        }
      }

      const flatValues = flattenToPathMap(values);
      const payload = {};

      leafPaths.forEach((path) => {
        if (Object.prototype.hasOwnProperty.call(flatValues, path)) {
          payload[path] = flatValues[path];
        } else {
          // For composite group fields (name_group, address_group) the value is
          // stored as an object at the root key, not flattened with dots.
          const directValue = getIn(values, path);
          if (directValue !== undefined) {
            payload[path] = directValue;
          }
        }
      });

      // Answers to hidden fields (and skipped steps) are not sent; the server
      // drops them too.
      let visiblePayload = payload;
      hiddenFields.forEach((k) => {
        if (Object.prototype.hasOwnProperty.call(visiblePayload, k)) {
          delete visiblePayload[k];
        } else if (k.indexOf('.') !== -1) {
          // A hidden field inside a Repeater group (`items.1.qty`).
          visiblePayload = deleteIn(visiblePayload, k);
        }
      });
      if (visiblePayload !== payload) {
        Object.keys(payload).forEach((k) => delete payload[k]);
        Object.assign(payload, visiblePayload);
      }

      // Debug logging for empty submissions
      debug('[SubtleForms] Submission Debug:', {
        leafPathsCount: leafPaths.length,
        leafPaths: leafPaths,
        valuesKeys: Object.keys(values),
        values: values,
        flatValuesKeys: Object.keys(flatValues),
        flatValues: flatValues,
        payloadKeys: Object.keys(payload),
        payload: payload,
        hasSteps: hasSteps,
        currentStepIndex: currentStepIndex,
        totalSteps: steps.length,
        stepsInfo: steps.map((step) => ({
          type: step.type,
          id: step.id,
          title: step.config?.title || step.config?.label,
          childrenCount: (step.children || step.fields || []).length,
        })),
      });

      try {
        // Add honeypot and time trap fields to payload. The honeypot input is
        // rendered in the DOM (Part B3); read its value so a bot that filled
        // it is rejected server-side.
        const honeypotInput = formRootRef.current?.querySelector(
          'input[data-subtleforms-honeypot]'
        );
        const submissionPayload = {
          ...payload,
          website_url: honeypotInput ? honeypotInput.value : '',
          form_rendered_at: await spamTokens.take(spamToken),
        };

        // Include CAPTCHA response (v2 or v3)
        const recaptchaResponse = document.querySelector(
          'input[name="g-recaptcha-response"]'
        );
        if (recaptchaResponse && recaptchaResponse.value) {
          submissionPayload['g-recaptcha-response'] = recaptchaResponse.value;
          debug(
            '[SubtleForms] Including g-recaptcha-response in payload'
          );
        }

        const hcaptchaResponse = document.querySelector(
          'input[name="h-captcha-response"]'
        );
        if (hcaptchaResponse && hcaptchaResponse.value) {
          submissionPayload['h-captcha-response'] = hcaptchaResponse.value;
          debug('[SubtleForms] Including h-captcha-response in payload');
        }

        const turnstileResponse = document.querySelector(
          'input[name="cf-turnstile-response"]'
        );
        if (turnstileResponse && turnstileResponse.value) {
          submissionPayload['cf-turnstile-response'] = turnstileResponse.value;
          debug(
            '[SubtleForms] Including cf-turnstile-response in payload'
          );
        }

        // Add-ons that wrap the form may check or add to the answers.
        for (const fn of Array.from(beforeSubmitRef.current)) {
          let outcome = null;
          try {
            outcome = await fn({ payload: submissionPayload, formId, restUrl, nonce: restNonce() });
          } catch (hookErr) {
            outcome = { stop: true, message: hookErr?.message || __('Submission failed.', 'subtleforms') };
          }
          if (outcome && outcome.stop) {
            setSubmitError(outcome.message || null);
            setSubmitting(false);
            return;
          }
        }

        if (blockOptions && blockOptions.ajax === false && !preview) {
          const classic = document.createElement('form');
          classic.method = 'post';
          classic.action = window.location.href;
          const add = (name, value) => {
            const input = document.createElement('input');
            input.type = 'hidden';
            input.name = name;
            input.value = value == null ? '' : String(value);
            classic.appendChild(input);
          };
          add('subtleforms_classic', '1');
          add('subtleforms_form_id', String(formId));
          // Logged-in visitors carry the REST nonce; without it the server
          // handles the post as a guest's (2.8.1). Guests have none.
          const classicNonce = restNonce();
          if (classicNonce) add('subtleforms_nonce', classicNonce);
          classicFieldInputs(submissionPayload).forEach(([name, value]) => add(name, value));
          document.body.appendChild(classic);
          // The browser is now posting and the page is about to be replaced.
          // Keep the form locked until then: releasing it here lets a second
          // click send the form again while the first post is still running.
          classicPostedRef.current = true;
          classic.submit();
          return;
        }

        const postSubmission = () =>
          restFetch('/submit', {
            method: 'POST',
            body: {
              form_id: formId,
              data: submissionPayload,
              ...(preview ? { preview: true } : {}),
            },
          });

        let response = await postSubmission();
        let result = await response.json();

        // The server answers 409 when the page was open for a long time, or
        // when the page ticket went out before it was traded, and hands back
        // a fresh submit token. Send the same answers once more with it. Only
        // once: if that is refused too, the visitor sees the message.
        const freshToken = result?.error?.meta?.spam_token;
        if (response.status === 409 && typeof freshToken === 'string' && freshToken) {
          submissionPayload.form_rendered_at = freshToken;
          response = await postSubmission();
          result = await response.json();
        }

        if (response.ok && result?.data?.success && result.data.redirect && !preview) {
          notifySubmitted(formId, instance, result.data.submission_id);
          // An add-on takes the visitor to another page.
          if (customOnSubmit) customOnSubmit(result.data);
          window.location.assign(result.data.redirect);
          return;
        }

        if (response.ok && result?.data?.success) {
          if (!preview) notifySubmitted(formId, instance, result.data.submission_id);
          // The server picks the confirmation (first conditional one that
          // matches, else the default); the same evaluator runs here as a
          // fallback for older servers.
          const conf =
            result.data.confirmation ||
            pickConfirmation(schema?.metadata, payload) ||
            {};
          const merge = (text, encode = false) =>
            fillConfirmation(text, {
              values: { ...flatValues, ...(typeof values === 'object' && values ? values : {}) },
              formTitle: schema?.metadata?.title || '',
              entryId: result?.data?.submission_id || '',
              fieldTypes: fieldTypesOf(schema),
              encode,
            });
          const globalRedirect = window.subtleformsFrontend?.redirectUrl || '';
          const redirectTo =
            conf.type === 'redirect' && conf.redirectUrl
              ? merge(conf.redirectUrl, true)
              : !conf.type && globalRedirect
              ? globalRedirect
              : '';

          if (redirectTo && !preview) {
            if (customOnSubmit) {
              customOnSubmit(result.data);
            }
            window.location.assign(redirectTo);
            return;
          }

          const ownMessage = conf.type === 'message' && conf.message;
          const message = ownMessage
            ? merge(conf.message)
            : redirectTo
            ? sprintf(
                /* translators: %s: URL */
                __('Visitors will be sent to %s.', 'subtleforms'),
                redirectTo
              )
            : window.subtleformsFrontend?.successMessage ||
              __('Thank you! Your submission has been received.', 'subtleforms');
          setConfirmationView({
            title: conf.type === 'message' ? merge(conf.title) : '',
            message,
            // Links in the message are found in your own text first, then the
            // answers are filled in, so an answer can never make a link.
            paragraphs: messageParagraphs(ownMessage ? conf.message : message, ownMessage ? merge : undefined),
            allowAnother: !!conf.allowAnother,
          });
          clearDraft(formId, instance);
          setSent(redirectTo ? null : { entryId: result.data.submission_id || '', values, payload });
          setSubmitSuccess(true);
          setSubmitCount((n) => n + 1);
          setValues({ ...defaultValues });
          setCurrentStepIndex(0);

          if (customOnSubmit) {
            customOnSubmit(result.data);
          }
        } else {
          // Field errors from the server (422, meta.fields) go on the fields
          // themselves, exactly like client-side errors (bug 2).
          const fieldErrors = serverFieldErrors(result);
          const count = Object.keys(fieldErrors).length;
          if (count > 0) {
            setValidationErrors(fieldErrors);
            setSubmitError(null);
            goToStepWithError(fieldErrors);
            focusFirstInvalid(count);
          } else {
            setSubmitError(
              result?.error?.message || result?.data?.message || __('Submission failed.', 'subtleforms')
            );
          }
        }
      } catch (err) {
        setSubmitError(__('Network error. Please try again.', 'subtleforms'));
      } finally {
        // A classic post keeps the form locked until the page is replaced.
        if (!classicPostedRef.current) {
          setSubmitting(false);
        }
      }
    },
    [
      formId,
      values,
      validateStep,
      leafPaths,
      preview,
      customOnSubmit,
      isSubmitIntentional,
      hasSteps,
      steps,
      hiddenFields,
      focusFirstInvalid,
      goToStepWithError,
      fieldsToRender,
      defaultValues,
      schema,
      spamToken,
      spamTokens,
      waitForMinimum,
      instance,
    ]
  );

  // One entry per submit: a double click, or Enter plus a click, while the
  // first request is still running does not send a second one (2.3.3).
  const submitLockRef = useRef(false);
  const handleSubmit = useCallback(
    async (e) => {
      if (submitLockRef.current) {
        e?.preventDefault?.();
        return;
      }
      submitLockRef.current = true;
      try {
        await handleSubmitOnce(e);
      } finally {
        if (!classicPostedRef.current) {
          submitLockRef.current = false;
        }
      }
    },
    [handleSubmitOnce]
  );

  // The browser's back button can bring this page back from its cache with the
  // classic post already sent. Unlock the form then, so it can be sent again.
  useEffect(() => {
    const unlock = (event) => {
      if (event.persisted && classicPostedRef.current) {
        classicPostedRef.current = false;
        submitLockRef.current = false;
        setSubmitting(false);
      }
    };
    window.addEventListener('pageshow', unlock);
    return () => window.removeEventListener('pageshow', unlock);
  }, []);

  // Handle explicit submit button click
  // Sets intent flag before form submission
  const handleExplicitSubmit = useCallback(() => {
    setIsSubmitIntentional(true);
    // Form onSubmit will be triggered naturally by button type="submit"
  }, []);

  // A post of this form without AJAX came back to this page (2.4.0): show the
  // confirmation, or the server's errors with the visitor's answers. Runs once,
  // after the schema is loaded.
  const classicHandledRef = useRef(false);
  useEffect(() => {
    if (classicHandledRef.current || !schema || !blockOptions?.classicResult) {
      return;
    }
    const outcome = classicOutcome(blockOptions.classicResult);
    classicHandledRef.current = true;
    forgetClassicToken();
    if (!outcome) {
      return;
    }
    if (outcome.ok) {
      notifySubmitted(formId, instance, outcome.submissionId);
      const conf = outcome.confirmation || {};
      const merge = (text, encode = false) =>
        fillConfirmation(text, {
          values: { ...flattenToPathMap(outcome.values), ...outcome.values },
          formTitle: schema?.metadata?.title || '',
          entryId: outcome.submissionId || '',
          fieldTypes: fieldTypesOf(schema),
          encode,
        });
      const ownMessage = conf.type === 'message' && conf.message;
      const message = ownMessage
        ? merge(conf.message)
        : window.subtleformsFrontend?.successMessage ||
          __('Thank you! Your submission has been received.', 'subtleforms');
      setConfirmationView({
        title: conf.type === 'message' ? merge(conf.title) : '',
        message,
        paragraphs: messageParagraphs(ownMessage ? conf.message : message, ownMessage ? merge : undefined),
        allowAnother: !!conf.allowAnother,
      });
      clearDraft(formId, instance);
      setSent({ entryId: outcome.submissionId || '', values: outcome.values || {} });
      setSubmitSuccess(true);
      return;
    }
    setValues((prev) => ({ ...prev, ...outcome.values }));
    const count = Object.keys(outcome.fieldErrors).length;
    if (count > 0) {
      setValidationErrors(outcome.fieldErrors);
      setSubmitError(null);
      goToStepWithError(outcome.fieldErrors);
      focusFirstInvalid(count);
    } else {
      setSubmitError(outcome.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schema]);

  if (loading || (initPending && !error)) {
    // Keep the server outline (or an empty container) instead of flashing
    // a loading line over a wiped mount.
    return null;
  }

  if (error) {
    return <div className='subtleforms-error'>{error}</div>;
  }

  // Use conversational renderer for conversational forms
  if (isConversational) {
    return (
      <ConversationalFormRenderer
        schema={schema}
        formId={formId}
        preview={preview}
        instance={instance}
        onSubmit={customOnSubmit}
        spamToken={spamToken}
        spamMinSeconds={spamMinSeconds}
      />
    );
  }

  if (submitSuccess) {
    const view = confirmationView || {
      title: '',
      message: __('Thank you! Your submission has been received.', 'subtleforms'),
    };
    return (
      <div className='subtleforms-success'>
        <div
          role='status'
          aria-live='polite'
          aria-atomic='true'
          className='subtleforms-success-message'>
          <span className='subtleforms-success-icon' aria-hidden='true'>
            <svg width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.5' strokeLinecap='round' strokeLinejoin='round'>
              <path d='M20 6 9 17l-5-5' />
            </svg>
          </span>
          {view.title && <h3>{view.title}</h3>}
          <ConfirmationText paragraphs={view.paragraphs || messageParagraphs(String(view.message))} />
          {view.allowAnother && (
            <button
              type='button'
              className='subtleforms-button subtleforms-button-secondary subtleforms-success-again'
              onClick={() => {
                setSubmitSuccess(false);
                setConfirmationView(null);
              }}>
              {__('Submit another response', 'subtleforms')}
            </button>
          )}
        </div>
        {sent && hasConfirmationItems() && <ConfirmationAfter sent={sent} schema={schema} formId={formId} instanceId={instance} />}
      </div>
    );
  }

  const isLastStep = !hasSteps || nextVisibleStep(currentStepIndex) === -1;
  const visibleSteps = hasSteps
    ? steps.filter((_, i) => isStepVisible(i))
    : [];

  // Block-level options (from the Gutenberg block or shortcode) take
 // precedence over schema metadata for title/description visibility and for
  // the theme. This keeps the editor preview and the frontend in sync.
  const showTitle =
    blockOptions?.showTitle ?? schema?.metadata?._showTitle ?? true;
  const showDescription =
    blockOptions?.showDescription ?? schema?.metadata?._showDescription ?? true;

  const blockAppearance = (() => {
    // "default" is what a block has until a theme is picked: the form keeps
    // the styling it was given in the builder (2.6.1). Any other theme is
    // the block's own choice and replaces it.
    const chosen = blockOptions?.theme;
    const theme = chosen && chosen !== 'default' ? chosen : schema?.metadata?._theme;
    if (!theme) {
      return null;
    }
    const preset = getPreset(theme) || getPreset('default');
    return {
      preset: preset.id,
      tokens: { ...preset.tokens },
      variants: { ...preset.variants },
    };
  })();

  const effectiveAppearance =
    blockAppearance || schema.metadata?.appearance;

  // Generate form type-aware CSS classes
  const formClassNames = [
    getFormClassNames(schema),
    formAppearanceClasses(effectiveAppearance),
    formScopeClass(formId),
  ]
    .filter(Boolean)
    .join(' ');

  // Appearance is applied as custom properties on the root, so every rule in the
  // public stylesheet picks it up by inheritance and no per-form CSS is emitted.
  const appearanceStyle = formAppearanceStyle(effectiveAppearance);
  // A theme form's buttons take the theme's button design (2.4.1).
  const buttonClass = (kind) =>
    ['subtleforms-button', `subtleforms-button-${kind}`, buttonThemeClass(effectiveAppearance)]
      .filter(Boolean)
      .join(' ');

  const actionProps = {
    formId,
    instanceId: instance,
    rawValues,
    schema,
    step: currentStepIndex,
    stepCount: Math.max(1, steps.length),
    setNotice,
  };

  return (
    <div
      ref={formRootRef}
      onFocusCapture={primeSpamToken}
      onInputCapture={primeSpamToken}
      className={formClassNames}
      style={appearanceStyle}
      data-sf-step={hasSteps ? currentStepIndex : undefined}>
      {/* Screen reader live region for submission results and validation announcements */}
      <div
        ref={liveRegionRef}
        role='status'
        aria-live='polite'
        aria-atomic='true'
        className='subtleforms-sr-only'
      >
        {liveMessage}
      </div>
      {draftKeeper(draft)}
      {formListeners({
        enabled: !preview && !isConversational && !submitSuccess && !initPending,
        formId,
        instance,
        schema,
        values,
        step: currentStepIndex,
        stepCount: Math.max(1, steps.length),
      })}

      {notice && (
        <p role='status' aria-live='polite' className='subtleforms-notice'>
          {notice}
        </p>
      )}

      {showTitle && schema.metadata?.title && (
        <h2 className='subtleforms-form-title'>{schema.metadata.title}</h2>
      )}

      {showDescription && schema.metadata?.description && (
        <p className='subtleforms-form-description'>
          {schema.metadata.description}
        </p>
      )}

      {hasSteps && (
        <StepNavigation
          steps={visibleSteps}
          currentStepIndex={Math.max(0, visibleSteps.indexOf(currentStep))}
          onStepClick={(index) => {
            // Allow clicking on completed steps. Indexes are of the visible
            // steps; map back to the full list.
            const target = steps.indexOf(visibleSteps[index]);
            if (target !== -1 && target <= currentStepIndex) {
              setCurrentStepIndex(target);
            }
          }}
        />
      )}

      <FormContext.Provider value={formContext}>
      {formWrappers.reduceRight((inner, Wrapper, index) => (
        <Wrapper key={index} form={wrapperForm}>{inner}</Wrapper>
      ), (
      <form
        role='form'
        aria-label={schema.metadata?.title || __('Form', 'subtleforms')}
        noValidate
        tabIndex={blockOptions?.tabIndex ? blockOptions.tabIndex : undefined}
        onSubmit={handleSubmit}>
        {/* Honeypot: a visually hidden field real users never see but bots
            fill in. The server rejects any submission that has a value here
            (Part B3). It is excluded from tab order and screen readers, its
            name is random per page view so autofill and password managers do
            not recognise it, and its label is not part of the page text that
            readers and scrapers pick up (bug 16). */}
        <div className='subtleforms-honeypot' aria-hidden='true'>
          <label htmlFor={honeypotId}>
            <span className='subtleforms-sr-only'>
              {__('Leave this field empty', 'subtleforms')}
            </span>
          </label>
          <input
            id={honeypotId}
            type='text'
            name={honeypotName}
            data-subtleforms-honeypot='1'
            tabIndex={-1}
            autoComplete='off'
            data-lpignore='true'
            data-1p-ignore='true'
            data-form-type='other'
            aria-hidden='true'
          />
        </div>
        {(submitError || (fieldDefaults.validationSummary !== false && errorSummary)) && (
          <div className='subtleforms-error' role='alert'>
            {submitError || errorSummary}
          </div>
        )}

        <div className='subtleforms-step-content'>
          {currentStepConfig.label && (
            <h3 className='subtleforms-step-title-main'>
              {currentStepConfig.label}
            </h3>
          )}
          {currentStepConfig.description && (
            <p className='subtleforms-step-description'>
              {currentStepConfig.description}
            </p>
          )}

          {formHasRequiredFields(schema) && (
            <p className='subtleforms-required-legend'>
              <span className='subtleforms-required' aria-hidden='true'>
                {requiredIndicatorMark(fieldDefaults)}
              </span>
              {' '}
              {__('indicates required fields', 'subtleforms')}
            </p>
          )}

          <div className='subtleforms-fields'>
            {fieldsToRender.map((field) => {
              const fieldKey = field.config?.key || field.key;

              if (hiddenFields.has(fieldKey)) {
                return null;
              }

              return (
                <FieldRenderer
                  key={fieldKey || field.id}
                  field={field}
                  fieldPath={fieldKey}
                  values={values}
                  onChange={handleChange}
                  errors={validationErrors}
                  hiddenFields={hiddenFields}
                />
              );
            })}
          </div>
        </div>

        <div className='subtleforms-buttons'>
          {hasSteps && prevVisibleStep(currentStepIndex) !== -1 && (
            <button
              type='button'
              className={buttonClass('prev')}
              onClick={handlePrevStep}>
              {__('Previous', 'subtleforms')}
            </button>
          )}

          {getSlotItems('form.actions').length > 0 && (
          <FormActions
            {...actionProps}
            buttonClass={buttonClass('prev')}
            primaryButtonClass={buttonClass('submit')}
          />
          )}

          {hasSteps && !isLastStep ? (
            // Multi-step: Show Next button (does NOT submit)
            <button
              type='button'
              className={buttonClass('next')}
              onClick={handleNextStep}>
              {__('Next', 'subtleforms')}
            </button>
          ) : (
            // Final step or single-page: Show Submit button (DOES submit)
            <button
              type='submit'
              className={buttonClass('submit')}
              disabled={submitting}
              onClick={handleExplicitSubmit}>
              {submitting
                ? __('Submitting…', 'subtleforms')
                : schema?.metadata?.submitText?.trim() ||
                  wrapperSubmitLabel ||
                  __('Submit', 'subtleforms')}
            </button>
          )}
        </div>
        {getSlotItems('form.actions.after').length > 0 && (
          <div className='subtleforms-actions-after'>
            <FormActions
              slot='form.actions.after'
              {...actionProps}
              buttonClass={buttonClass('prev')}
              primaryButtonClass={buttonClass('submit')}
              inputClass='subtleforms-input'
            />
          </div>
        )}
      </form>
      ))}
      </FormContext.Provider>
    </div>
  );
}
