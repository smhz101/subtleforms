import Icon from '../../ui/Icon';

/**
 * Icons of the extension cards, by the icon name in the catalog. The catalog
 * (built in, from add-ons and from the store) names them like the WordPress
 * icon font; the cards draw the icons of the app.
 */
const ICONS = {
  'admin-plugins': Icon.Puzzle,
  'admin-users': Icon.User,
  backup: Icon.Clock,
  cart: Icon.ShoppingCart,
  'chart-area': Icon.BarChart2,
  'chart-bar': Icon.BarChart2,
  'calendar-alt': Icon.Calendar,
  clock: Icon.Clock,
  cloud: Icon.Cloud,
  'database-export': Icon.Database,
  edit: Icon.PenLine,
  'edit-page': Icon.Edit3,
  'editor-table': Icon.Calculator,
  email: Icon.Mail,
  'email-alt': Icon.Mail,
  'format-image': Icon.Image,
  heart: Icon.Heart,
  lightbulb: Icon.Lightbulb,
  'media-archive': Icon.FileUp,
  'media-document': Icon.FileText,
  'money-alt': Icon.CreditCard,
  networking: Icon.Network,
  randomize: Icon.Split,
  'rest-api': Icon.Webhook,
  tag: Icon.Tag,
  translation: Icon.Languages,
};

/**
 * @param {string} name Icon name from the catalog.
 * @return {Function} Icon component; the puzzle piece for a name without one.
 */
export function getExtensionIcon(name) {
  return Object.hasOwn(ICONS, name) ? ICONS[name] : Icon.Puzzle;
}
