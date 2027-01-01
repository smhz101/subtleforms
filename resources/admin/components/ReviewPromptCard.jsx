import { ReviewPrompt } from '../ui';
import { apiClient } from '../data/apiClient';

/** Move focus to the page heading once the card is gone. */
function focusHeading() {
  const target = document.querySelector('#sf-main h1') || document.getElementById('sf-main');
  if (target) {
    if (!target.hasAttribute('tabindex')) {
      target.setAttribute('tabindex', '-1');
    }
    target.focus();
  }
}

/**
 * The rating prompt wired to the server. The server decides whether it shows
 * (subtleformsAdmin.reviewPrompt). Each action is stored for the user; a
 * failed request shows nothing, the card stays hidden for this page view.
 *
 * @param {Object}  props
 * @param {boolean} props.show Eligibility (tests); read from the page when omitted.
 * @param {boolean} props.slim One line instead of a card.
 */
export default function ReviewPromptCard({ show, slim = false }) {
  const eligible = show ?? !!window.subtleformsAdmin?.reviewPrompt;
  if (!eligible) {
    return null;
  }
  const send = (action) => () => {
    focusHeading();
    apiClient.post('/review-prompt', { action }).catch(() => {});
  };
  return <ReviewPrompt slim={slim} onRate={send('rate')} onLater={send('later')} onDone={send('done')} />;
}
