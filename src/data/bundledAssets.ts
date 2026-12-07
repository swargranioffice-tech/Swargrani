import heroMaroonCape from '../assets/images/hero_indo_western_maroon_1794810295219.jpg';
import stitchedBlush from '../assets/images/cat_stitched_suits_1794810295568.jpg';
import unstitchedFlatlay from '../assets/images/cat_unstitched_suits_1794810295581.jpg';
import designerIvoryJacket from '../assets/images/cat_designer_suits_1794810296531.jpg';
import partyMaroonPeplum from '../assets/images/cat_party_wear_1794810296406.jpg';
import festiveChampagneAnarkali from '../assets/images/cat_festive_collection_1794810297238.jpg';
import casualIvoryCoord from '../assets/images/cat_casual_wear_1794810297891.jpg';
import fabricZariDetail from '../assets/images/fabric_zari_detail_1794810298807.jpg';
import shararaBlush from '../assets/images/product_sharara_blush_1794811155116.jpg';
import straightIvory from '../assets/images/product_straight_ivory_1794811157803.jpg';
import unstitchedGeorgette from '../assets/images/product_unstitched_georgette_1794811157304.jpg';
import weddingIndoWestern from '../assets/images/product_wedding_indo_western_1794811157317.jpg';
import swargraniAppIcon from '../assets/images/swargrani_app_icon_1796185876134.jpg';

export const BUNDLED_IMAGES = {
  heroMaroonCape,
  stitchedBlush,
  unstitchedFlatlay,
  designerIvoryJacket,
  partyMaroonPeplum,
  festiveChampagneAnarkali,
  casualIvoryCoord,
  fabricZariDetail,
  shararaBlush,
  straightIvory,
  unstitchedGeorgette,
  weddingIndoWestern,
} as const;

const ASSET_ENTRIES: Array<[string, string]> = [
  ['hero_indo_western_maroon_1794810295219.jpg', heroMaroonCape],
  ['cat_stitched_suits_1794810295568.jpg', stitchedBlush],
  ['cat_unstitched_suits_1794810295581.jpg', unstitchedFlatlay],
  ['cat_designer_suits_1794810296531.jpg', designerIvoryJacket],
  ['cat_party_wear_1794810296406.jpg', partyMaroonPeplum],
  ['cat_festive_collection_1794810297238.jpg', festiveChampagneAnarkali],
  ['cat_casual_wear_1794810297891.jpg', casualIvoryCoord],
  ['fabric_zari_detail_1794810298807.jpg', fabricZariDetail],
  ['product_sharara_blush_1794811155116.jpg', shararaBlush],
  ['product_straight_ivory_1794811157803.jpg', straightIvory],
  ['product_unstitched_georgette_1794811157304.jpg', unstitchedGeorgette],
  ['product_wedding_indo_western_1794811157317.jpg', weddingIndoWestern],
  ['swargrani_app_icon_1796185876134.jpg', swargraniAppIcon],
];

export const LEGACY_ASSET_MAP: Record<string, string> = {};
for (const [filename, resolvedUrl] of ASSET_ENTRIES) {
  LEGACY_ASSET_MAP[filename] = resolvedUrl;
  LEGACY_ASSET_MAP[`/src/assets/images/${filename}`] = resolvedUrl;
  LEGACY_ASSET_MAP[`src/assets/images/${filename}`] = resolvedUrl;
  LEGACY_ASSET_MAP[`/assets/images/${filename}`] = resolvedUrl;
}
