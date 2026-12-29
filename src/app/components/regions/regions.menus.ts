import { retrieveResolvedModel } from "@baw-api/resolver-common";
import { RouterStateSnapshot } from "@angular/router";
import { projectMenuItem } from "@components/projects/projects.menus";
import { Category, menuItem, menuRoute } from "@interfaces/menusInterfaces";
import { Region } from "@models/Region";
import {
  defaultAnnotationDownloadIcon,
  defaultEditIcon,
  defaultNewIcon,
  isProjectEditorPredicate,
  regionGroup,
} from "src/app/app.menus";
import { CommonRouteTitles } from "src/app/stringConstants";
import {
  regionRoute,
  regionsRoute,
  shallowRegionsRoute,
} from "./regions.routes";

export const shallowRegionsCategory: Category = {
  icon: ["fas", "map-signs"],
  label: "Sites",
  route: shallowRegionsRoute,
};

export const shallowRegionsMenuItem = menuRoute({
  icon: ["fas", "map-signs"],
  label: "Sites",
  route: shallowRegionsRoute,
  tooltip: () => "View sites I have access to",
  order: 3,
});

export const shallowNewRegionMenuItem = menuRoute({
  icon: defaultNewIcon,
  label: "New site",
  parent: shallowRegionsMenuItem,
  predicate: isProjectEditorPredicate,
  route: shallowRegionsRoute.add("new"),
  tooltip: () => "Create a new site",
});

export const regionsCategory: Category = {
  ...shallowRegionsCategory,
  route: regionsRoute,
};

export const regionMenuItem = menuRoute({
  icon: ["fas", "map-marked-alt"],
  label: "Site",
  parent: projectMenuItem,
  route: regionRoute,
  tooltip: () => "The current site",
  // @ts-ignore: TODO: remove once strict mode is fully enabled, see https://github.com/QutEcoacoustics/workbench-client/issues/2686
  breadcrumbResolve: (pageInfo) =>
    retrieveResolvedModel(pageInfo, Region)?.name,
  // @ts-ignore: TODO: remove once strict mode is fully enabled, see https://github.com/QutEcoacoustics/workbench-client/issues/2686
  title: (routeData: RouterStateSnapshot): string => {
    const componentModel = routeData.root.firstChild!.data;
    return componentModel?.region?.model?.name ?? "Unknown";
  },
});

export const newRegionMenuItem = menuRoute({
  ...shallowNewRegionMenuItem,
  route: regionsRoute.add("new"),
});

export const editRegionMenuItem = menuRoute({
  icon: defaultEditIcon,
  label: "Edit",
  group: regionGroup,
  parent: regionMenuItem,
  predicate: isProjectEditorPredicate,
  route: regionMenuItem.route.add("edit"),
  tooltip: () => "Change the details for this site",
  title: () => CommonRouteTitles.routeEditTitle,
});

export const regionAnnotationsMenuItem = menuItem({
  icon: defaultAnnotationDownloadIcon,
  label: "Download Annotations",
  parent: regionMenuItem,
  tooltip: () => "Download annotations for this site",
});
