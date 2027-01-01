import { useState, useId } from '@wordpress/element';
import { Button } from './controls';
import { __ } from '@wordpress/i18n';
import Icon from './Icon';
import './ReviewPrompt.scss';

export const REVIEW_URL = 'https://wordpress.org/support/plugin/subtleforms/reviews/#new-post';

/**
 * Ask for a WordPress.org rating. A card in the style of the Dashboard cards.
 * It hides at once on any action; the caller stores the choice.
 *
 * @param {Object}   props
 * @param {string}   props.title     Heading.
 * @param {string}   props.text      Body text.
 * @param {string}   props.rateLabel Label of the primary link.
 * @param {string}   props.rateUrl   Where the primary link goes.
 * @param {Function} props.onRate    Called when the rate link is used.
 * @param {Function} props.onLater   Called for "Maybe later" and Dismiss.
 * @param {Function} props.onDone    Called for "I already did".
 * @param {boolean}  props.slim      One line instead of a card.
 */
export default function ReviewPrompt({
  title = __('Enjoying Subtle Forms?', 'subtleforms'),
  text = __('A quick rating on WordPress.org helps other people find it.', 'subtleforms'),
  rateLabel = __('Rate Subtle Forms', 'subtleforms'),
  rateUrl = REVIEW_URL,
  onRate,
  onLater,
  onDone,
  slim = false,
}) {
  const [hidden, setHidden] = useState(false);
  const titleId = useId();

  if (hidden) {
    return null;
  }

  const act = (handler) => () => {
    setHidden(true);
    handler?.();
  };

  return (
    <section className={slim ? 'sf-panel sf-review-prompt sf-review-prompt--slim' : 'sf-panel sf-review-prompt'} aria-labelledby={titleId}>
      <header className='sf-panel__header'>
        <h2 className='sf-panel__title' id={titleId}>
          {title}
        </h2>
        <Button
          className='sf-review-prompt__dismiss'
          icon={<Icon.Close size={16} aria-hidden='true' />}
          label={__('Dismiss', 'subtleforms')}
          size='small'
          onClick={act(onLater)}
        />
      </header>
      <div className='sf-panel__body'>
        <p className='sf-review-prompt__text'>{text}</p>
        <div className='sf-review-prompt__actions'>
          <Button
            variant={slim ? 'link' : 'primary'}
            href={rateUrl}
            target='_blank'
            rel='noopener noreferrer'
            onClick={act(onRate)}>
            {rateLabel}
            <span className='screen-reader-text'> {__('(opens in a new tab)', 'subtleforms')}</span>
          </Button>
          <Button variant={slim ? 'tertiary' : 'secondary'} onClick={act(onLater)}>
            {__('Maybe later', 'subtleforms')}
          </Button>
          <Button variant='tertiary' onClick={act(onDone)}>
            {__('I already did', 'subtleforms')}
          </Button>
        </div>
      </div>
    </section>
  );
}
