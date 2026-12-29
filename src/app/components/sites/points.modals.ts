import { menuModal } from "@menu/widgetItem";
import { AnnotationDownloadComponent } from "@shared/annotation-download/annotation-download.component";
import {
  annotationsGroup,
  defaultAnnotationDownloadIcon,
  pointGroup,
} from "src/app/app.menus";
import { pointMenuItem } from "./points.menus";
import { deleteSiteModal } from "./sites.modals";
import { DeleteSiteModalComponent } from "./components/delete-site-modal/delete-site-modal.component";

export const pointAnnotationsModal = menuModal({
  icon: defaultAnnotationDownloadIcon,
  label: "Download",
  group: annotationsGroup,
  tooltip: () => "Download annotations for this point",
  component: AnnotationDownloadComponent,
  modalOpts: {},
});

export const deletePointModal = menuModal({
  ...deleteSiteModal,
  label: "Delete",
  group: pointGroup,
  parent: pointMenuItem,
  tooltip: () => "Delete this point",
  component: DeleteSiteModalComponent,
  options: {
    isPoint: true,
  },
});
