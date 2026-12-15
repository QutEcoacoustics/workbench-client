import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  TemplateRef,
  inject,
  signal,
  viewChild,
} from "@angular/core";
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
import { DatatableDefaultsDirective } from "@directives/datatable/defaults/defaults.directive";
import { DatatablePaginationDirective } from "@directives/datatable/pagination/pagination.directive";
import { BawApiError } from "@helpers/custom-errors/baw-api-error";
import { defaultSuccessMsg } from "@helpers/formTemplate/formTemplate";
import { PageComponent } from "@helpers/page/pageComponent";
import { IPageInfo } from "@helpers/page/pageInfo";
import { ModalComponent } from "@menu/widget.component";
import { Export, ExportStatus } from "@models/Export";
import { Project } from "@models/Project";
import { NgbModal } from "@ng-bootstrap/ng-bootstrap";
import { ToastService } from "@services/toasts/toasts.service";
import { DatetimeComponent } from "@shared/datetime-formats/datetime/datetime/datetime.component";
import { DeleteModalComponent } from "@shared/delete-modal/delete-modal.component";
import { UserLinkComponent } from "@shared/user-link/user-link.component";
import { DatatableComponent, NgxDatatableModule } from "@swimlane/ngx-datatable";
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
  Subscription,
  takeUntil,
  tap,
  timer,
} from "rxjs";

const projectKey = "project";
const regionKey = "region";
const siteKey = "site";
/** How long to wait before refreshing the list while an export is generating */
const refreshIntervalMilliseconds = 10000;
/** Statuses after which an export will not change anymore */
const finalExportStatuses: ExportStatus[] = ["ready", "failed"];

@Component({
  selector: "baw-exports",
  templateUrl: "./list.component.html",
  imports: [
    NgxDatatableModule,
    DatatableDefaultsDirective,
    DatatablePaginationDirective,
    DatetimeComponent,
    DeleteModalComponent,
    UserLinkComponent,
  ],
})
class ExportListComponent
  extends PageComponent
  implements OnInit, AfterViewInit
{
  private readonly exportsApi = inject(ExportsService);
  private readonly route = inject(ActivatedRoute);
  private readonly modals = inject(NgbModal);
  private readonly notifications = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly datatable = viewChild(DatatableComponent);
  private readonly datatableElement = viewChild(DatatableComponent, {
    read: ElementRef,
  });
  // TODO: TEMPORARY, only needed by mockExports
  private readonly associationInjector = inject(ASSOCIATION_INJECTOR);

  protected readonly failure = signal(false);
  protected filters$!: BehaviorSubject<Filters<Export>>;
  private refreshSubscription?: Subscription;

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
  }

  public ngAfterViewInit(): void {
    const datatable = this.datatable();
    const element: HTMLElement | undefined =
      this.datatableElement()?.nativeElement;
    if (!datatable || !element) {
      return;
    }

    // After a page reload, the table can measure its width before the page
    // layout (e.g. the side menu) has finished rendering, which makes its
    // columns too wide. Recalculating whenever its width changes fixes this.
    const resizeObserver = new ResizeObserver(() => datatable.recalculate());
    resizeObserver.observe(element);
    this.destroyRef.onDestroy(() => resizeObserver.disconnect());
  }

  protected readonly getModels = (
    filters: Filters<Export>,
  ): Observable<Export[]> =>
    // TODO: TEMPORARY mock, restore this.exportsApi.filter(filters)
    of(mockExports(filters, this.associationInjector)).pipe(
      tap((exports) => this.refreshWhileGenerating(exports)),
    );

  protected downloadUrl(exportModel: Export): string {
    return this.exportsApi.downloadUrl(exportModel);
  }

  protected isGenerating(exportModel: Export): boolean {
    return !finalExportStatuses.includes(exportModel.status!);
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

  /**
   * Exports are generated in the background, so we refresh the list until
   * every export on the current page has finished.
   */
  private refreshWhileGenerating(exports: Export[]): void {
    this.refreshSubscription?.unsubscribe();
    if (!exports.some((exportModel) => this.isGenerating(exportModel))) {
      return;
    }

    this.refreshSubscription = timer(refreshIntervalMilliseconds)
      .pipe(takeUntil(this.unsubscribe))
      .subscribe(() => this.reloadList());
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
