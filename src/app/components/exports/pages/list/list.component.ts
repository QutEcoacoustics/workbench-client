import { Component, OnInit, TemplateRef, inject, signal } from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import { RenderMode } from "@angular/ssr";
import { Filters, Meta } from "@baw-api/baw-api.service";
import { ExportsService } from "@baw-api/export/exports.service";
import { projectResolvers } from "@baw-api/project/projects.service";
import { regionResolvers } from "@baw-api/region/regions.service";
import {
  hasResolvedSuccessfully,
  retrieveResolvers,
} from "@baw-api/resolver-common";
import { siteResolvers } from "@baw-api/site/sites.service";
import {
  exportsCategories,
  exportsMenuItems,
  newExportMenuItems,
} from "@components/exports/exports.menus";
import { ExportRoute } from "@components/exports/exports.routes";
import { ExportPollingService } from "@components/exports/services/export-polling.service";
import { DatatableDefaultsDirective } from "@directives/datatable/defaults/defaults.directive";
import { DatatablePaginationDirective } from "@directives/datatable/pagination/pagination.directive";
import { BawApiError } from "@helpers/custom-errors/baw-api-error";
import { defaultSuccessMsg } from "@helpers/formTemplate/formTemplate";
import { PageComponent } from "@helpers/page/pageComponent";
import { IPageInfo } from "@helpers/page/pageInfo";
import { ModalComponent } from "@menu/widget.component";
import { Export } from "@models/Export";
import { Project } from "@models/Project";
import { NgbModal } from "@ng-bootstrap/ng-bootstrap";
import { ToastService } from "@services/toasts/toasts.service";
import { DatetimeComponent } from "@shared/datetime-formats/datetime/datetime/datetime.component";
import { DeleteModalComponent } from "@shared/delete-modal/delete-modal.component";
import { UserLinkComponent } from "@shared/user-link/user-link.component";
import { NgxDatatableModule } from "@swimlane/ngx-datatable";
import { List } from "immutable";
// TODO: TEMPORARY mock imports, remove with mockExports below
import { toCamelCase } from "@helpers/case-converter/case-converter";
import { IExport } from "@models/Export";
import { AssociationInjector } from "@models/ImplementsInjector";
import { ASSOCIATION_INJECTOR } from "@services/association-injector/association-injector.tokens";
import exportListMock from "../../mock/export-list.mock.json";
import {
  of,
  BehaviorSubject,
  Observable,
  takeUntil,
  tap,
} from "rxjs";

const projectKey = "project";
const regionKey = "region";
const siteKey = "site";

@Component({
  selector: "baw-exports",
  templateUrl: "./list.component.html",
  providers: [ExportPollingService],
  imports: [
    NgxDatatableModule,
    DatatableDefaultsDirective,
    DatatablePaginationDirective,
    DatetimeComponent,
    DeleteModalComponent,
    UserLinkComponent,
  ],
})
class ExportListComponent extends PageComponent implements OnInit {
  private readonly exportsApi = inject(ExportsService);
  private readonly route = inject(ActivatedRoute);
  private readonly modals = inject(NgbModal);
  private readonly notifications = inject(ToastService);
  private readonly exportPolling = inject(ExportPollingService);
  // TODO: TEMPORARY, only needed by mockExports
  private readonly associationInjector = inject(ASSOCIATION_INJECTOR);

  protected readonly failure = signal(false);
  protected filters$!: BehaviorSubject<Filters<Export>>;

  public ngOnInit(): void {
    const models = retrieveResolvers(this.route.snapshot.data as IPageInfo);
    if (!hasResolvedSuccessfully(models)) {
      this.failure.set(true);
      return;
    }

    const project = models[projectKey] as Project;
    this.filters$ = new BehaviorSubject<Filters<Export>>({
      filter: { projectId: { eq: project.id } },
      sorting: { orderBy: "createdAt", direction: "desc" },
    });

    this.exportPolling.reload$
      .pipe(takeUntil(this.unsubscribe))
      .subscribe(() => this.reloadList());
  }

  protected readonly getModels = (
    filters: Filters<Export>,
  ): Observable<Export[]> =>
    // TODO: TEMPORARY mock, restore this.exportsApi.filter(filters)
    of(mockExports(filters, this.associationInjector)).pipe(
      tap((exports) => this.exportPolling.watch(exports)),
    );

  protected downloadUrl(exportModel: Export): string {
    return this.exportsApi.downloadUrl(exportModel);
  }

  protected async confirmDeletion(
    template: TemplateRef<ModalComponent>,
    exportModel: Export,
  ): Promise<void> {
    const modal = this.modals.open(template);
    const userConfirmed = await modal.result.catch(() => false);
    if (!userConfirmed) {
      return;
    }

    this.exportsApi
      .destroy(exportModel)
      .pipe(takeUntil(this.unsubscribe))
      .subscribe({
        complete: () => {
          this.notifications.success(
            defaultSuccessMsg("destroyed", exportModel.name!),
          );
          this.reloadList();
        },
        error: (error: BawApiError) => this.notifications.error(error.message),
      });
  }

  protected asExport(model: unknown): Export {
    return model as Export;
  }

  private reloadList(): void {
    this.filters$.next(this.filters$.getValue());
  }
}

function getPageInfo(subRoute: ExportRoute): IPageInfo {
  return {
    pageRoute: exportsMenuItems[subRoute],
    category: exportsCategories[subRoute],
    menus: {
      actions: List([exportsMenuItems[subRoute], newExportMenuItems[subRoute]]),
    },
    resolvers: {
      [projectKey]: projectResolvers.show,
      [regionKey]: regionResolvers.showOptional,
      [siteKey]: siteResolvers.showOptional,
    },
    renderMode: RenderMode.Client,
  };
}

ExportListComponent.linkToRoute(getPageInfo("project"))
  .linkToRoute(getPageInfo("region"))
  .linkToRoute(getPageInfo("site"))
  .linkToRoute(getPageInfo("siteAndRegion"));

export { ExportListComponent };

// TODO: TEMPORARY mock list, remove once the exports API is available
function mockExports(
  filters: Filters<Export>,
  injector: AssociationInjector,
): Export[] {
  console.warn("TEMP mock export list request", filters);
  const response = toCamelCase(exportListMock);

  return response.data.map((data) => {
    const exportModel = new Export(data as unknown as IExport, injector);
    exportModel.addMetadata(response.meta as unknown as Meta);
    return exportModel;
  });
}
