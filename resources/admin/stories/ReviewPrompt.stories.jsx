/**
 * ReviewPrompt Stories
 */
import ReviewPrompt from '../ui/ReviewPrompt';

export default {
  title: 'Components/ReviewPrompt',
  component: ReviewPrompt,
  tags: ['autodocs'],
};

export const Default = {};

export const CustomText = {
  args: {
    title: 'Enjoying this plugin?',
    text: 'A quick rating helps other people find it.',
    rateLabel: 'Rate it',
  },
};
