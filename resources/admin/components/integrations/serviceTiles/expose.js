import '../../../../shared/extend';
import ServiceTileGrid from './ServiceTileGrid';
import ServiceDetailHeader from './ServiceDetailHeader';
import { BackLink, ScreenHeader } from '../screen/ScreenHeader';
import GuideCard from '../screen/GuideCard';
import PanelSkeleton from '../screen/PanelSkeleton';
import { useIntegrationShell } from '../../settings/extensions/integrationShell';

/**
 * Put the shared tile grid and service header on the public extension object
 * (`window.SubtleFormsExtend`), so an add-on draws the same screens (SubtleForms
 * Pro does it for CRM). Available since 2.7.5; add-ons check for it.
 *
 * @param {Object} target The object to add them to; defaults to `window.SubtleFormsExtend`.
 * @return {Object} The object.
 */
export function exposeServiceTiles(target = typeof window !== 'undefined' ? window.SubtleFormsExtend : null) {
  if (target) {
    target.ServiceTileGrid = ServiceTileGrid;
    target.ServiceDetailHeader = ServiceDetailHeader;
    target.ScreenHeader = ScreenHeader;
    target.BackLink = BackLink;
    target.GuideCard = GuideCard;
    target.PanelSkeleton = PanelSkeleton;
    target.useIntegrationShell = useIntegrationShell;
  }
  return target;
}

exposeServiceTiles();
