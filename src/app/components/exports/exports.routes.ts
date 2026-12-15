import { projectRoute } from "@components/projects/projects.routes";
import { regionRoute } from "@components/regions/regions.routes";
import { pointRoute } from "@components/sites/points.routes";
import { siteRoute } from "@components/sites/sites.routes";
import { isLoggedInGuard } from "@guards/security/is-logged-in/is-logged-in.guard";
import { StrongRoute } from "@interfaces/strongRoute";

const exportsRouteName = "exports";
const newExportRouteName = "new";

// Projects can be publicly readable, so the page resolvers would succeed for
// guests even though only logged in users can view and create exports.
const exportRouteConfig = { canActivate: [isLoggedInGuard] };

export type ExportRoute = "project" | "region" | "site" | "siteAndRegion";
export type ExportStrongRoutes = Record<ExportRoute, StrongRoute>;

/** The list of previous exports */
export const exportsRoute: ExportStrongRoutes = {
  /** /projects/:projectId/sites/:siteId/exports */
  site: siteRoute.add(exportsRouteName, undefined, exportRouteConfig),
  /** /projects/:projectId/regions/:regionId/points/:siteId/exports */
  siteAndRegion: pointRoute.add(exportsRouteName, undefined, exportRouteConfig),
  /** /projects/:projectId/regions/:regionId/exports */
  region: regionRoute.add(exportsRouteName, undefined, exportRouteConfig),
  /** /projects/:projectId/exports */
  project: projectRoute.add(exportsRouteName, undefined, exportRouteConfig),
};

/** The form to create a new export */
export const newExportRoute: ExportStrongRoutes = {
  /** /projects/:projectId/sites/:siteId/exports/new */
  site: exportsRoute.site.add(newExportRouteName, undefined, exportRouteConfig),
  /** /projects/:projectId/regions/:regionId/points/:siteId/exports/new */
  siteAndRegion: exportsRoute.siteAndRegion.add(
    newExportRouteName,
    undefined,
    exportRouteConfig,
  ),
  /** /projects/:projectId/regions/:regionId/exports/new */
  region: exportsRoute.region.add(
    newExportRouteName,
    undefined,
    exportRouteConfig,
  ),
  /** /projects/:projectId/exports/new */
  project: exportsRoute.project.add(
    newExportRouteName,
    undefined,
    exportRouteConfig,
  ),
};
