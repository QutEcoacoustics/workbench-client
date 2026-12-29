import { menuModal } from "@menu/widgetItem";
import { AnnotationDownloadComponent } from "@shared/annotation-download/annotation-download.component";
import {
  annotationsGroup,
  defaultAnnotationDownloadIcon,
  defaultDeleteIcon,
  isLoggedInPredicate,
  isProjectEditorPredicate,
  siteGroup,
} from "src/app/app.menus";
import { siteMenuItem } from "./sites.menus";
import { SiteDetailsComponent } from "./pages/details/details.component";
import { DeleteSiteModalComponent } from "./components/delete-site-modal/delete-site-modal.component";

export const siteAnnotationsModal = menuModal({
  icon: defaultAnnotationDownloadIcon,
  label: "Download",
  group: annotationsGroup,
  tooltip: () => "Download annotations for this site",
  predicate: isLoggedInPredicate,
  component: AnnotationDownloadComponent,
  modalOpts: {},
});

export const deleteSiteModal = menuModal({
  icon: defaultDeleteIcon,
  label: "Delete",
  group: siteGroup,
  parent: siteMenuItem,
  tooltip: () => "Delete this site",
  predicate: isProjectEditorPredicate,
  component: DeleteSiteModalComponent,
  // @ts-ignore: TODO: remove once strict mode is fully enabled, see https://github.com/QutEcoacoustics/workbench-client/issues/2686
  successCallback: (pageComponentInstance?: SiteDetailsComponent) => pageComponentInstance!.deleteModel(),
  options: {
    isPoint: false,
  },
});

