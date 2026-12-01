import { projectMenuItem } from "@components/projects/projects.menus";
import { regionMenuItem } from "@components/regions/regions.menus";
import { pointMenuItem } from "@components/sites/points.menus";
import { siteMenuItem } from "@components/sites/sites.menus";
import { Category, MenuRoute, menuRoute } from "@interfaces/menusInterfaces";
import { isLoggedInPredicate } from "src/app/app.menus";
import { ExportRoute, exportRoute } from "./exports.routes";

export type ExportMenuRoutes = Record<ExportRoute, MenuRoute>;

function makeExportCategory(subRoute: ExportRoute): Category {
  return {
    icon: ["fas", "file-export"],
    label: "Export Annotations",
    route: exportRoute[subRoute],
  };
}

function makeExportMenuItem(
  subRoute: ExportRoute,
  parent?: MenuRoute,
): MenuRoute {
  return menuRoute({
    icon: ["fas", "file-export"],
    label: "Export Annotations",
    tooltip: () => "Export annotations",
    route: exportRoute[subRoute],
    predicate: isLoggedInPredicate,
    parent,
  });
}

export const exportMenuItems: ExportMenuRoutes = {
  /** /projects/:projectId/sites/:siteId/export */
  site: makeExportMenuItem("site", siteMenuItem),
  /** /projects/:projectId/regions/:regionId/points/:siteId/export */
  siteAndRegion: makeExportMenuItem("siteAndRegion", pointMenuItem),
  /** /projects/:projectId/regions/:regionId/export */
  region: makeExportMenuItem("region", regionMenuItem),
  /** /projects/:projectId/export */
  project: makeExportMenuItem("project", projectMenuItem),
};

export const exportCategories = {
  site: makeExportCategory("site"),
  siteAndRegion: makeExportCategory("siteAndRegion"),
  region: makeExportCategory("region"),
  project: makeExportCategory("project"),
};
