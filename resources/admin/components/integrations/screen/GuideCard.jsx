import { useId, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { Button } from '../../../ui/controls';
import { Card } from '../../../ui/settings';
import ConnectionSteps from '../ConnectionSteps';
import './screen.scss';

/**
 * A "How to connect" guide as its own card: the title, an optional link and
 * Show steps / Hide steps on the right, and the numbered steps in the body.
 *
 * @param {Object}  props
 * @param {string}  props.title       Card title.
 * @param {boolean} props.defaultOpen Whether the steps start open.
 * @param {*}       props.link        Optional node next to the toggle (for example a link to the service).
 * The rest (`intro`, `steps`, `note`) goes to ConnectionSteps.
 */
export default function GuideCard({ title, defaultOpen = false, link = null, id, ...guide }) {
  const auto = useId();
  const panelId = `${id || `sf-guide-${auto}`}-panel`;
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Card
      className={`sf-guide${open ? ' is-open' : ''}`}
      title={title}
      actions={
        <>
          {link}
          <Button variant='tertiary' aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((value) => !value)}>
            {open ? __('Hide steps', 'subtleforms') : __('Show steps', 'subtleforms')}
          </Button>
        </>
      }>
      <div id={panelId} hidden={!open}>
        <ConnectionSteps id={id || 'sf-guide'} collapsible={false} {...guide} />
      </div>
    </Card>
  );
}
