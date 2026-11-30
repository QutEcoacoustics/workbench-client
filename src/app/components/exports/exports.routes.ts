import { projectRoute } from "@components/projects/projects.routes";
import { regionRoute } from "@components/regions/regions.routes";
import { pointRoute } from "@components/sites/points.routes";
import { siteRoute } from "@components/sites/sites.routes";
import { isLoggedInGuard } from "@guards/security/is-logged-in/is-logged-in.guard";
import { StrongRoute } from "@interfaces/strongRoute";

const exportRouteName = "export";

// Projects can be publicly readable, so the page resolvers would succeed for
// guests even though only logged in users can create exports.
const exportRouteGuards = [isLoggedInGuard];

export type ExportRoute = "project" | "region" | "site" | "siteAndRegion";
export type ExportStrongRoutes = Record<ExportRoute, StrongRoute>;

export const exportRoute: ExportStrongRoutes = {
  /** /projects/:projectId/sites/:siteId/export */
  site: siteRoute.add(exportRouteName, undefined, {
    canActivate: exportRouteGuards,
  }),
  /** /projects/:projectId/regions/:regionId/points/:siteId/export */
  siteAndRegion: pointRoute.add(exportRouteName, undefined, {
    canActivate: exportRouteGuards,
  }),
  /** /projects/:projectId/regions/:regionId/export */
  region: regionRoute.add(exportRouteName, undefined, {
    canActivate: exportRouteGuards,
  }),
  /** /projects/:projectId/export */
  project: projectRoute.add(exportRouteName, undefined, {
    canActivate: exportRouteGuards,
  }),
};
