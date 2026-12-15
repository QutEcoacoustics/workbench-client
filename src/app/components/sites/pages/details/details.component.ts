import { Component, inject, OnInit } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { projectResolvers } from "@baw-api/project/projects.service";
import { regionResolvers } from "@baw-api/region/regions.service";
import {
  hasResolvedSuccessfully,
  retrieveResolvers,
} from "@baw-api/resolver-common";
import { siteResolvers, SitesService } from "@baw-api/site/sites.service";
import { annotationMenuItems } from "@components/annotations/annotation.menu";
import { audioRecordingMenuItems } from "@components/audio-recordings/audio-recording.menus";
import { exportsMenuItems } from "@components/exports/exports.menus";
import { shallowRegionsRoute } from "@components/regions/regions.routes";
import { reportMenuItems } from "@components/reports/reports.menu";
import {
  editPointMenuItem,
  pointMenuItem,
  pointsCategory,
} from "@components/sites/points.menus";
import {
  deletePointModal,
  pointAnnotationsModal,
} from "@components/sites/points.modals";
import {
  deleteSiteModal,
  siteAnnotationsModal,
} from "@components/sites/sites.modals";
import { visualizeMenuItem } from "@components/visualize/visualize.menus";
import { defaultSuccessMsg } from "@helpers/formTemplate/formTemplate";
import { PageComponent } from "@helpers/page/pageComponent";
import { IPageInfo } from "@helpers/page/pageInfo";
import {
  licenseWidgetMenuItem,
  permissionsWidgetMenuItem,
} from "@menu/widget.menus";
import { Project } from "@models/Project";
import { Region } from "@models/Region";
import { Site } from "@models/Site";
import { ConfigService } from "@services/config/config.service";
import { ToastService } from "@services/toasts/toasts.service";
import { List } from "immutable";
import { takeUntil } from "rxjs";
import { SiteComponent } from "../../components/site/site.component";
import {
  editSiteMenuItem,
  siteMenuItem,
  sitesCategory,
} from "../../sites.menus";

export const siteMenuItemActions = [
  annotationMenuItems.map.site,
  deleteSiteModal,
  visualizeMenuItem,
  siteAnnotationsModal,
  exportsMenuItems.site,
  editSiteMenuItem,
  audioRecordingMenuItems.list.site,
  audioRecordingMenuItems.batch.site,
  reportMenuItems.new.site,
  annotationMenuItems.search.site,
];

export const pointMenuItemActions = [
  deletePointModal,
  visualizeMenuItem,
  pointAnnotationsModal,
  exportsMenuItems.siteAndRegion,
  editPointMenuItem,
  audioRecordingMenuItems.list.siteAndRegion,
  audioRecordingMenuItems.batch.siteAndRegion,
  reportMenuItems.new.siteAndRegion,
  annotationMenuItems.search.siteAndRegion,
  annotationMenuItems.map.siteAndRegion,
];

const projectKey = "project";
const regionKey = "region";
const siteKey = "site";

/**
 * Site Details Component
 */
@Component({
  selector: "baw-site-details",
  template: `
    @if (!failure) {
      <baw-site [project]="project" [region]="region" [site]="site"></baw-site>
    }
  `,
  imports: [SiteComponent],
})
class SiteDetailsComponent extends PageComponent implements OnInit {
  protected readonly route = inject(ActivatedRoute);
  private readonly sitesApi = inject(SitesService);
  private readonly router = inject(Router);
  private readonly notifications = inject(ToastService);
  private readonly config = inject(ConfigService);

  public project!: Project;
  public region?: Region;
  public site!: Site;
  public failure!: boolean;

  public ngOnInit(): void {
    const models = retrieveResolvers(this.route.snapshot.data as IPageInfo);

    if (!hasResolvedSuccessfully(models)) {
      this.failure = true;
      return;
    }

    this.project = models[projectKey] as Project;
    this.region = models[regionKey] as Region;
    this.site = models[siteKey] as Site;
  }

  public deleteModel(): void {
    this.sitesApi
      .destroy(this.site, this.project)
      .pipe(takeUntil(this.unsubscribe))
      .subscribe({
        complete: () => {
          this.notifications.success(
            defaultSuccessMsg("destroyed", this.site!.name || "Unknown"),
          );

          // points have a parent region. Therefore, if the site is a point, navigate to the region details page
          // if the site is not a point, the parent item is conditional on if projects are hidden
          // if projects are hidden, navigate to the sites list page, if projects are shown, navigate to the parent project details page
          if (this.site.isPoint) {
            // @ts-ignore: TODO: remove once strict mode is fully enabled, see https://github.com/QutEcoacoustics/workbench-client/issues/2686
            this.router.navigateByUrl(this.region.viewUrl);
          } else {
            const hideProjects = this.config.settings.hideProjects;
            this.router.navigateByUrl(
              hideProjects
                ? shallowRegionsRoute.toRouterLink()
                : this.project.viewUrl,
            );
          }
        },
      });
  }
}

SiteDetailsComponent.linkToRoute({
  category: sitesCategory,
  pageRoute: siteMenuItem,
  menus: {
    actions: List(siteMenuItemActions),
    actionWidgets: List([permissionsWidgetMenuItem, licenseWidgetMenuItem]),
  },
  resolvers: {
    [projectKey]: projectResolvers.show,
    [siteKey]: siteResolvers.show,
  },
}).linkToRoute({
  category: pointsCategory,
  pageRoute: pointMenuItem,
  menus: {
    actions: List(pointMenuItemActions),
    actionWidgets: List([permissionsWidgetMenuItem, licenseWidgetMenuItem]),
  },
  resolvers: {
    [projectKey]: projectResolvers.show,
    [regionKey]: regionResolvers.show,
    [siteKey]: siteResolvers.show,
  },
});

export { SiteDetailsComponent };
