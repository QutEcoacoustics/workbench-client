import { RouterStateSnapshot } from "@angular/router";
import { retrieveResolvedModel } from "@baw-api/resolver-common";
import { Category, menuRoute, TitleOptionsHash } from "@interfaces/menusInterfaces";
import { Project } from "@models/Project";
import {
  defaultEditIcon,
  defaultNewIcon,
  defaultPermissionsIcon,
  isAdminPredicate,
  isLoggedInPredicate,
  isProjectEditorPredicate,
  projectGroup,
} from "src/app/app.menus";
import { CommonRouteTitles } from "src/app/stringConstants";
import {
  editProjectPermissionsRoute,
  projectRoute,
  projectsRoute,
} from "./projects.routes";

/*
  Projects Category
*/
export const projectsCategory: Category = {
  label: "Projects",
  icon: ["fas", "globe-asia"],
  route: projectsRoute,
};

export const projectsMenuItem = menuRoute({
  icon: ["fas", "globe-asia"],
  label: "Projects",
  order: 4,
  route: projectsRoute,
  tooltip: () => "View projects I have access to",
  // @ts-ignore: TODO: remove once strict mode is fully enabled, see https://github.com/QutEcoacoustics/workbench-client/issues/2686
  title: (_routerState: RouterStateSnapshot, titleOptions: TitleOptionsHash) =>
    titleOptions.hideProjects ? "Sites" : "Projects",
});

export const newProjectMenuItem = menuRoute({
  icon: defaultNewIcon,
  label: "New project",
  parent: projectsMenuItem,
  predicate: isLoggedInPredicate,
  route: projectsRoute.add("new"),
  tooltip: () => "Create a new project",
});

export const requestProjectMenuItem = menuRoute({
  icon: defaultPermissionsIcon,
  label: "Request access",
  parent: projectsMenuItem,
  predicate: isLoggedInPredicate,
  route: projectsRoute.add("request"),
  tooltip: () => "Request access to a project not listed here",
});

/*
  Project Category
*/

export const projectCategory: Category = {
  label: "Project",
  icon: projectsCategory.icon,
  route: projectRoute,
};

export const projectMenuItem = menuRoute({
  icon: ["fas", "folder-open"],
  label: "Project",
  parent: projectsMenuItem,
  route: projectRoute,
  tooltip: () => "The current project",
  // @ts-ignore: TODO: remove once strict mode is fully enabled, see https://github.com/QutEcoacoustics/workbench-client/issues/2686
  breadcrumbResolve: (pageInfo) =>
    retrieveResolvedModel(pageInfo, Project)?.name,
  // @ts-ignore: TODO: remove once strict mode is fully enabled, see https://github.com/QutEcoacoustics/workbench-client/issues/2686
  title: (routeData: RouterStateSnapshot): string => {
    const componentModel = routeData.root.firstChild!.data;
    return componentModel?.project?.model?.name ?? "Unknown";
  },
});

export const editProjectMenuItem = menuRoute({
  icon: defaultEditIcon,
  label: "Edit",
  group: projectGroup,
  parent: projectMenuItem,
  predicate: isProjectEditorPredicate,
  route: projectMenuItem.route.add("edit"),
  tooltip: () => "Change the details for this project",
  title: () => CommonRouteTitles.routeEditTitle,
});

export const editProjectPermissionsMenuItem = menuRoute({
  icon: defaultPermissionsIcon,
  label: "Permissions",
  group: projectGroup,
  parent: projectMenuItem,
  predicate: isProjectEditorPredicate,
  route: editProjectPermissionsRoute,
  tooltip: () => "Edit this projects permissions",
});

export const assignSiteMenuItem = menuRoute({
  icon: ["fas", "toolbox"],
  label: "Assign sites",
  group: projectGroup,
  parent: projectMenuItem,
  // This is an admin only tool
  predicate: isAdminPredicate,
  route: projectMenuItem.route.add("assign"),
  tooltip: () => "Change which sites belong to this project",
});
