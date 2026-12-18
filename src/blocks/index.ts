import { AboutBlock } from './About/config'
import { AchieversListBlock } from './AchieversList/config'
import { CategoryCardsBlock } from './CategoryCards/config'
import { CategoryIntroBlock } from './CategoryIntro/config'
import { CategoryMapBlock } from './CategoryMap/config'
import { DevelopmentPreviewBlock } from './DevelopmentPreview/config'
import { EducationHealthBlock } from './EducationHealth/config'
import { ExplorePlacesBlock } from './ExplorePlaces/config'
import { FeaturedPlacesBlock } from './FeaturedPlaces/config'
import { HeroBlock } from './Hero/config'
import { ImportantContactsBlock } from './ImportantContacts/config'
import { VillageCalendarBlock } from './VillageCalendar/config'
import { LatestNewsBlock } from './LatestNews/config'
import { LocationCardBlock } from './LocationCard/config'
import { MapPreviewBlock } from './MapPreview/config'
import { MediaTextBlock } from './MediaText/config'
import { PageHeroBlock } from './PageHero/config'
import { PlaceDirectoryBlock } from './PlaceDirectory/config'
import { ResidentServicesBlock } from './ResidentServices/config'
import { SuggestBoxBlock } from './SuggestBox/config'
import { NewsPortalBlock } from './NewsPortal/config'
import { RichContentBlock } from './RichContent/config'
import { UpcomingEventsBlock } from './UpcomingEvents/config'
import { VillageIntroBlock } from './VillageIntro/config'
import { VillageMapBlock } from './VillageMap/config'
import { VillagePrideBlock } from './VillagePride/config'
import { VillageStatsBlock } from './VillageStats/config'

/** Every block available in a Page's layout, in the order shown in the block picker. */
export const pageBlocks = [
  HeroBlock,
  VillageStatsBlock,
  AboutBlock,
  ExplorePlacesBlock,
  MapPreviewBlock,
  EducationHealthBlock,
  LatestNewsBlock,
  VillagePrideBlock,
  DevelopmentPreviewBlock,
  ResidentServicesBlock,
  ImportantContactsBlock,
  VillageCalendarBlock,
  // Inner pages
  PageHeroBlock,
  VillageIntroBlock,
  MediaTextBlock,
  LocationCardBlock,
  VillageMapBlock,
  RichContentBlock,
  // Places section
  CategoryIntroBlock,
  CategoryCardsBlock,
  FeaturedPlacesBlock,
  PlaceDirectoryBlock,
  CategoryMapBlock,
  SuggestBoxBlock,
  // News section
  NewsPortalBlock,
  AchieversListBlock,
  UpcomingEventsBlock,
]
