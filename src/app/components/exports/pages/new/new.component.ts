import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from "@angular/core";
import { AbstractControl, FormGroup } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { RenderMode } from "@angular/ssr";
import { ShallowAudioEventsService } from "@baw-api/audio-event/audio-events.service";
import { Filters } from "@baw-api/baw-api.service";
import { ExportsService } from "@baw-api/export/exports.service";
import { projectResolvers } from "@baw-api/project/projects.service";
import { regionResolvers } from "@baw-api/region/regions.service";
import {
  hasResolvedSuccessfully,
  retrieveResolvers,
} from "@baw-api/resolver-common";
import { siteResolvers } from "@baw-api/site/sites.service";
import { AnnotationSearchFormComponent } from "@components/annotations/components/annotation-search-form/annotation-search-form.component";
import { annotationSearchParametersResolvers } from "@components/annotations/components/annotation-search-form/annotation-search-parameters.resolver";
import { AnnotationSearchParameters } from "@components/annotations/components/annotation-search-form/annotationSearchParameters";
import {
  exportsMenuItems,
  newExportCategories,
  newExportMenuItems,
} from "@components/exports/exports.menus";
import { ExportRoute } from "@components/exports/exports.routes";
import { CollapsibleSectionComponent } from "@components/reports/components/collapsible-section/collapsible-section.component";
import { BawApiError } from "@helpers/custom-errors/baw-api-error";
import { defaultSuccessMsg } from "@helpers/formTemplate/formTemplate";
import { PageComponent } from "@helpers/page/pageComponent";
import { IPageInfo } from "@helpers/page/pageInfo";
import { AudioEvent } from "@models/AudioEvent";
import { Annotation } from "@models/data/Annotation";
import {
  CamtrapDpCaptureMethod,
  CamtrapDpContributor,
  CamtrapDpRole,
  CamtrapDpSamplingDesign,
  Export,
  ExportType,
} from "@models/Export";
import { AssociationInjector } from "@models/ImplementsInjector";
import { Project } from "@models/Project";
import { Region } from "@models/Region";
import { Site } from "@models/Site";
import { NgbPagination } from "@ng-bootstrap/ng-bootstrap";
import {
  FormlyFieldConfig,
  FormlyFormOptions,
  FormlyModule,
} from "@ngx-formly/core";
import { ASSOCIATION_INJECTOR } from "@services/association-injector/association-injector.tokens";
import { AnnotationService } from "@services/models/annotations/annotation.service";
import { ToastService } from "@services/toasts/toasts.service";
import { AnnotationEventCardComponent } from "@shared/audio-event-card/annotation-event-card.component";
import { ErrorHandlerComponent } from "@shared/error-handler/error-handler.component";
import { LoadingComponent } from "@shared/loading/loading.component";
import { List } from "immutable";
import {
  catchError,
  from,
  Observable,
  of,
  Subject,
  switchMap,
  takeUntil,
} from "rxjs";
import schema from "../../export.schema.json";
// TODO: TEMPORARY mock imports, remove with the mocked calls below
import { toCamelCase } from "@helpers/case-converter/case-converter";
import { IExport } from "@models/Export";
import exportCreatedMock from "../../mock/export-created.mock.json";

const projectKey = "project";
const regionKey = "region";
const siteKey = "site";
const searchParametersKey = "searchParameters";

interface ExportContributor {
  title?: string; // name of the person
  organization?: string;
  email?: string;
  path?: string;
  role?: CamtrapDpRole;
}

/** The export form model. Its keys mirror the export API request. */
interface ExportFormModel {
  exportType?: ExportType;
  name?: string;
  /**
   * Set from the annotation search form. The field has no formly type, so
   * formly stores the value but does not render anything for it.
   */
  filter?: Filters<AudioEvent>["filter"];
  /**
   * Sent to the API as `obfuscate_locations: !preciseCoordinates`. The API
   * rejects precise coordinates for non-owners.
   */
  preciseCoordinates?: boolean;
  options?: {
    contributors?: ExportContributor[];
    projectCaptureMethod?: CamtrapDpCaptureMethod[];
    projectSamplingDesign?: CamtrapDpSamplingDesign;
    forcedTimezone?: string | null;
    emitProjectLicense?: boolean;
  };
}

interface PreviewPage {
  annotations: Annotation[];
  total: number;
  error: BawApiError | null;
}

const previewPageSize = 24;

@Component({
  selector: "baw-export-new",
  templateUrl: "./new.component.html",
  styleUrl: "./new.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AnnotationEventCardComponent,
    AnnotationSearchFormComponent,
    CollapsibleSectionComponent,
    ErrorHandlerComponent,
    FormlyModule,
    LoadingComponent,
    NgbPagination,
  ],
})
class ExportNewComponent extends PageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly associationInjector: AssociationInjector =
    inject(ASSOCIATION_INJECTOR);
  private readonly audioEventsApi = inject(ShallowAudioEventsService);
  private readonly annotationService = inject(AnnotationService);
  private readonly exportsApi = inject(ExportsService);
  private readonly notifications = inject(ToastService);

  protected readonly previewPageSize = previewPageSize;

  protected readonly failure = signal(false);
  protected readonly project = signal<Project | null>(null);
  protected readonly region = signal<Region | null>(null);
  protected readonly site = signal<Site | null>(null);
  protected readonly searchParameters =
    signal<AnnotationSearchParameters | null>(null);

  protected readonly annotationSearchExpanded = signal(true);
  protected readonly previewExpanded = signal(false);
  protected readonly exportParametersExpanded = signal(true);
  protected readonly previewLoading = signal(false);
  protected readonly previewPage = signal(1);
  protected readonly previewResults = signal<PreviewPage>({
    annotations: [],
    total: 0,
    error: null,
  });
  private readonly previewRequests = new Subject<void>();

  private previewOutdated = true;

  /** The most specific model that the export is scoped to by the route. */
  protected readonly scopeModel = computed(
    () => this.site() ?? this.region() ?? this.project(),
  );

  public readonly exportForm = new FormGroup<Record<string, AbstractControl>>(
    {},
  );
  // formly mutates its field configs, so each page gets its own copy
  protected readonly exportFields = structuredClone(
    schema.fields,
  ) as FormlyFieldConfig[];
  protected exportModel: ExportFormModel = {};
  protected readonly exportOptions: FormlyFormOptions = {
    formState: { projectName: "" },
  };
  protected readonly exportType = signal<ExportType>("camtrap_dp");

  protected readonly exportSubmitting = signal(false);

  public ngOnInit(): void {
    const models = retrieveResolvers(this.route.snapshot.data as IPageInfo);

    if (!hasResolvedSuccessfully(models)) {
      this.failure.set(true);
      return;
    }

    const project = models[projectKey] as Project | undefined;
    if (!project) {
      console.error("No project was found in the route");
      this.failure.set(true);
      return;
    }

    const region = (models[regionKey] as Region | undefined) ?? null;
    const site = (models[siteKey] as Site | undefined) ?? null;
    const searchParameters = models[
      searchParametersKey
    ] as AnnotationSearchParameters;

    searchParameters.injector = this.associationInjector;
    searchParameters.routeProjectModel = project;

    if (region) {
      searchParameters.routeRegionModel = region;
    }

    if (site) {
      searchParameters.routeSiteModel = site;
    }

    this.project.set(project);
    this.region.set(region);
    this.site.set(site);
    this.searchParameters.set(searchParameters);

    this.exportOptions.formState.projectName = project.name;
    this.exportModel = {
      filter: searchParameters.toFilter().filter,
      options: { contributors: [{}] },
    };

    // switchMap cancels any request that is still in progress, so that a slow
    // response cannot replace the results of newer filters.
    this.previewRequests
      .pipe(
        switchMap(() => this.fetchPreview()),
        takeUntil(this.unsubscribe),
      )
      .subscribe((results) => {
        this.previewResults.set(results);
        this.previewLoading.set(false);
      });
  }

  protected updateExportType(exportType: string): void {
    this.exportType.set(exportType as ExportType);
    this.exportForm.get("exportType")?.setValue(exportType);
  }

  protected generateExport(): void {
    this.exportForm.markAllAsTouched();
    if (this.exportForm.invalid) {
      return;
    }

    this.exportSubmitting.set(true);

    // TODO: TEMPORARY mock, restore this.exportsApi.create(this.createExportModel())
    console.warn("TEMP mock export request", this.createExportModel());
    of(new Export(toCamelCase(exportCreatedMock.data) as unknown as IExport))
      .pipe(takeUntil(this.unsubscribe))
      .subscribe({
        next: (exportModel) => {
          this.exportSubmitting.set(false);
          this.notifications.success(
            defaultSuccessMsg("created", exportModel.name!),
          );
          this.router.navigateByUrl(this.exportListUrl());
        },
        error: (error: BawApiError) => {
          this.exportSubmitting.set(false);
          this.notifications.error(error.message);
        },
      });
  }

  protected updateSearchParameters(model: AnnotationSearchParameters): void {
    this.searchParameters.set(model);
    this.router.navigate([], { queryParams: model.toQueryParams() });
    this.exportForm.get("filter")?.setValue(model.toFilter().filter);

    this.previewPage.set(1);
    this.previewOutdated = true;
    if (this.previewExpanded()) {
      this.loadPreview();
    }
  }

  protected updatePreviewExpanded(expanded: boolean): void {
    this.previewExpanded.set(expanded);

    // The preview is only loaded once the section is expanded because
    // rendering the annotation cards (and their spectrograms) is expensive.
    if (expanded && this.previewOutdated) {
      this.loadPreview();
    }
  }

  protected updatePreviewPage(page: number): void {
    this.previewPage.set(page);
    this.loadPreview();
  }

  /** The list of previous exports at the same level as this page */
  private exportListUrl(): string {
    const region = this.region();
    const site = this.site();
    let subRoute: ExportRoute = "project";
    if (site) {
      subRoute = region ? "siteAndRegion" : "site";
    } else if (region) {
      subRoute = "region";
    }

    return exportsMenuItems[subRoute].route.toRouterLink({
      projectId: this.project()!.id!,
      regionId: region?.id ?? "",
      siteId: site?.id ?? "",
    });
  }

  private createExportModel(): Export {
    const { name, filter, preciseCoordinates, options } = this.exportModel;

    return new Export({
      name,
      exportType: "camtrap_dp",
      projectId: this.project()!.id,
      filter,
      obfuscateLocations: !preciseCoordinates,
      exportOptions: {
        ...options,
        contributors: options?.contributors?.map(removeEmptyValues),
        forcedTimezone: options?.forcedTimezone ?? null,
      },
    });
  }

  private loadPreview(): void {
    this.previewOutdated = false;
    this.previewLoading.set(true);
    this.previewRequests.next();
  }

  private fetchPreview(): Observable<PreviewPage> {
    const { filter, sorting } = this.searchParameters()!.toFilter();

    return this.audioEventsApi
      .filter({
        filter,
        sorting,
        paging: { page: this.previewPage(), items: previewPageSize },
        projection: { add: ["verificationSummary"] },
      })
      .pipe(
        switchMap((audioEvents) => from(this.toPreviewPage(audioEvents))),
        catchError((error: BawApiError) =>
          of({ annotations: [], total: 0, error }),
        ),
      );
  }

  private async toPreviewPage(audioEvents: AudioEvent[]): Promise<PreviewPage> {
    const annotations = await Promise.all(
      audioEvents.map((audioEvent) => this.annotationService.show(audioEvent)),
    );
    const total = audioEvents[0]?.getMetadata()?.paging?.total ?? 0;

    return { annotations, total, error: null };
  }
}

/**
 * The API rejects empty optional contributor fields, which formly sets when a
 * field is cleared.
 */
function removeEmptyValues(
  contributor: CamtrapDpContributor,
): CamtrapDpContributor {
  return Object.fromEntries(
    Object.entries(contributor).filter(([, value]) => value !== ""),
  );
}

function getPageInfo(subRoute: ExportRoute): IPageInfo {
  return {
    pageRoute: newExportMenuItems[subRoute],
    category: newExportCategories[subRoute],
    menus: {
      actions: List([exportsMenuItems[subRoute], newExportMenuItems[subRoute]]),
    },
    resolvers: {
      [projectKey]: projectResolvers.show,
      [regionKey]: regionResolvers.showOptional,
      [siteKey]: siteResolvers.showOptional,
      [searchParametersKey]: annotationSearchParametersResolvers.showOptional,
    },
    // We use client rendering because the "have not been verified by me" filter
    // depends on the logged in user, which is not known during SSR.
    renderMode: RenderMode.Client,
  };
}

ExportNewComponent.linkToRoute(getPageInfo("project"))
  .linkToRoute(getPageInfo("region"))
  .linkToRoute(getPageInfo("site"))
  .linkToRoute(getPageInfo("siteAndRegion"));

export { ExportNewComponent };
