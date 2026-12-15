import { projectMenuItem } from "@components/projects/projects.menus";
import { regionMenuItem } from "@components/regions/regions.menus";
import { pointMenuItem } from "@components/sites/points.menus";
import { siteMenuItem } from "@components/sites/sites.menus";
import { Category, MenuRoute, menuRoute } from "@interfaces/menusInterfaces";
import { isLoggedInPredicate } from "src/app/app.menus";
import { ExportRoute, exportsRoute, newExportRoute } from "./exports.routes";

export type ExportMenuRoutes = Record<ExportRoute, MenuRoute>;
export type ExportCategories = Record<ExportRoute, Category>;

function makeExportsCategory(subRoute: ExportRoute): Category {
  return {
    icon: ["fas", "file-zipper"],
    label: "Export",
    route: exportsRoute[subRoute],
  };
}

function makeExportsMenuItem(
  subRoute: ExportRoute,
  parent: MenuRoute,
): MenuRoute {
  return menuRoute({
    icon: ["fas", "file-zipper"],
    label: "Export Annotations",
    tooltip: () => "View and download your exports for this project",
    title: () => "Previous Annotations",
    route: exportsRoute[subRoute],
    predicate: isLoggedInPredicate,
    parent,
  });
}

function makeNewExportCategory(subRoute: ExportRoute): Category {
  return {
    icon: ["fas", "file-export"],
    label: "Export Annotations",
    route: newExportRoute[subRoute],
  };
}

function makeNewExportMenuItem(
  subRoute: ExportRoute,
  parent: MenuRoute,
): MenuRoute {
  return menuRoute({
    icon: ["fas", "file-export"],
    label: "New Export Annotation",
    tooltip: () => "Export annotations",
    route: newExportRoute[subRoute],
    predicate: isLoggedInPredicate,
    parent,
  });
}

/** Menu items for the list of previous exports */
export const exportsMenuItems: ExportMenuRoutes = {
  /** /projects/:projectId/sites/:siteId/exports */
  site: makeExportsMenuItem("site", siteMenuItem),
  /** /projects/:projectId/regions/:regionId/points/:siteId/exports */
  siteAndRegion: makeExportsMenuItem("siteAndRegion", pointMenuItem),
  /** /projects/:projectId/regions/:regionId/exports */
  region: makeExportsMenuItem("region", regionMenuItem),
  /** /projects/:projectId/exports */
  project: makeExportsMenuItem("project", projectMenuItem),
};

export const exportsCategories: ExportCategories = {
  site: makeExportsCategory("site"),
  siteAndRegion: makeExportsCategory("siteAndRegion"),
  region: makeExportsCategory("region"),
  project: makeExportsCategory("project"),
};

/** Menu items for the new export form */
export const newExportMenuItems: ExportMenuRoutes = {
  /** /projects/:projectId/sites/:siteId/exports/new */
  site: makeNewExportMenuItem("site", exportsMenuItems.site),
  /** /projects/:projectId/regions/:regionId/points/:siteId/exports/new */
  siteAndRegion: makeNewExportMenuItem(
    "siteAndRegion",
    exportsMenuItems.siteAndRegion,
  ),
  /** /projects/:projectId/regions/:regionId/exports/new */
  region: makeNewExportMenuItem("region", exportsMenuItems.region),
  /** /projects/:projectId/exports/new */
  project: makeNewExportMenuItem("project", exportsMenuItems.project),
};

export const newExportCategories: ExportCategories = {
  site: makeNewExportCategory("site"),
  siteAndRegion: makeNewExportCategory("siteAndRegion"),
  region: makeNewExportCategory("region"),
  project: makeNewExportCategory("project"),
};
