import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  OnInit,
  signal,
  viewChild,
  viewChildren,
} from "@angular/core";
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { RenderMode } from "@angular/ssr";
import { ShallowAudioEventsService } from "@baw-api/audio-event/audio-events.service";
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
  exportCategories,
  exportMenuItems,
} from "@components/exports/exports.menus";
import { ExportRoute } from "@components/exports/exports.routes";
import { BawApiError } from "@helpers/custom-errors/baw-api-error";
import { PageComponent } from "@helpers/page/pageComponent";
import { IPageInfo } from "@helpers/page/pageInfo";
import { AudioEvent } from "@models/AudioEvent";
import { Annotation } from "@models/data/Annotation";
import { AssociationInjector } from "@models/ImplementsInjector";
import { Project } from "@models/Project";
import { Region } from "@models/Region";
import { Site } from "@models/Site";
import { CollapsibleSectionComponent } from "@components/reports/components/collapsible-section/collapsible-section.component";
import { NgbPagination } from "@ng-bootstrap/ng-bootstrap";
import { FormlyFieldConfig, FormlyModule } from "@ngx-formly/core";
import { ASSOCIATION_INJECTOR } from "@services/association-injector/association-injector.tokens";
import { AnnotationService } from "@services/models/annotations/annotation.service";
import { AnnotationEventCardComponent } from "@shared/audio-event-card/annotation-event-card.component";
import { ErrorHandlerComponent } from "@shared/error-handler/error-handler.component";
import { LoadingComponent } from "@shared/loading/loading.component";
import {
  catchError,
  from,
  Observable,
  of,
  Subject,
  switchMap,
  takeUntil,
} from "rxjs";
import timezoneSchema from "./export-timezone.schema.json";
import {
  CamtrapDpCaptureMethod,
  CamtrapDpRole,
  CamtrapDpSamplingDesign,
  captureMethodOptions,
  contributorRoleOptions,
  ExportFormat,
  exportFormatOptions,
  samplingDesignOptions,
} from "./exportOptions";

const projectKey = "project";
const regionKey = "region";
const siteKey = "site";
const searchParametersKey = "searchParameters";

/** The backend validates export names to be between 2 and 255 characters. */
const nameMinLength = 2;
const nameMaxLength = 255;
const maxEmittableLicenseLength = 32;

interface ContributorControls {
  name: FormControl<string>;
  organization: FormControl<string>;
  email: FormControl<string>;
  path: FormControl<string>;
  role: FormControl<CamtrapDpRole>;
}

interface CamtrapDpControls {
  name: FormControl<string>;
  preciseCoordinates: FormControl<boolean>;
  contributors: FormArray<FormGroup<ContributorControls>>;
  projectCaptureMethod: FormControl<CamtrapDpCaptureMethod[]>;
  projectSamplingDesign: FormControl<CamtrapDpSamplingDesign>;
  emitProjectLicense: FormControl<boolean>;
  timezone: FormGroup;
}

interface TimezoneModel {
  forcedTimezone: string | null;
}

interface PreviewPage {
  annotations: Annotation[];
  total: number;
  error: BawApiError | null;
}

const previewPageSize = 24;

@Component({
  selector: "baw-annotation-export",
  templateUrl: "./export.component.html",
  styleUrl: "./export.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AnnotationSearchFormComponent,
    AnnotationEventCardComponent,
    CollapsibleSectionComponent,
    ErrorHandlerComponent,
    FormlyModule,
    LoadingComponent,
    NgbPagination,
    ReactiveFormsModule,
  ],
})
class AnnotationExportComponent extends PageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly associationInjector: AssociationInjector =
    inject(ASSOCIATION_INJECTOR);
  private readonly audioEventsApi = inject(ShallowAudioEventsService);
  private readonly annotationService = inject(AnnotationService);

  private readonly contributorNameInputs = viewChildren<
    ElementRef<HTMLInputElement>
  >("contributorNameInput");
  private readonly addContributorButton = viewChild<
    ElementRef<HTMLButtonElement>
  >("addContributorButton");

  protected readonly formatOptions = exportFormatOptions;
  protected readonly roleOptions = contributorRoleOptions;
  protected readonly captureMethodOptions = captureMethodOptions;
  protected readonly samplingDesignOptions = samplingDesignOptions;
  protected readonly nameMinLength = nameMinLength;
  protected readonly nameMaxLength = nameMaxLength;
  protected readonly previewPageSize = previewPageSize;

  protected readonly failure = signal(false);
  protected readonly project = signal<Project | null>(null);
  protected readonly region = signal<Region | null>(null);
  protected readonly site = signal<Site | null>(null);
  protected readonly searchParameters =
    signal<AnnotationSearchParameters | null>(null);
  protected readonly format = signal<ExportFormat>("camtrapDp");
  protected readonly contributorAnnouncement = signal("");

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

  protected readonly projectLicense = computed(
    () => this.project()?.license ?? null,
  );

  protected readonly canEmitLicense = computed(
    () => (this.projectLicense()?.length ?? 0) <= maxEmittableLicenseLength,
  );

  protected readonly timezoneFields: FormlyFieldConfig[] =
    timezoneSchema.fields;
  protected readonly timezoneModel: TimezoneModel = { forcedTimezone: null };

  public readonly camtrapDpForm = new FormGroup<CamtrapDpControls>({
    name: new FormControl("", {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(nameMinLength),
        Validators.maxLength(nameMaxLength),
      ],
    }),
    preciseCoordinates: new FormControl(false, { nonNullable: true }),
    contributors: new FormArray([this.createContributor()], {
      validators: [Validators.required],
    }),
    projectCaptureMethod: new FormControl<CamtrapDpCaptureMethod[]>([], {
      nonNullable: true,
      validators: [Validators.required],
    }),
    projectSamplingDesign: new FormControl<CamtrapDpSamplingDesign>(
      "simpleRandom",
      { nonNullable: true },
    ),
    emitProjectLicense: new FormControl(false, { nonNullable: true }),
    timezone: new FormGroup({}),
  });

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

    this.camtrapDpForm.controls.name.setValue(
      (project.name ?? "").slice(0, nameMaxLength),
    );
    this.applyLicenseRule();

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

  protected get contributors(): FormArray<FormGroup<ContributorControls>> {
    return this.camtrapDpForm.controls.contributors;
  }

  protected updateSearchParameters(model: AnnotationSearchParameters): void {
    this.searchParameters.set(model);
    this.router.navigate([], { queryParams: model.toQueryParams() });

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

  protected updateFormat(format: ExportFormat): void {
    this.format.set(format);

    // Disabled controls are excluded from validation, so hidden Camtrap DP
    // settings cannot invalidate a CSV export. Values are kept so that they
    // are restored when the user switches back to Camtrap DP.
    if (format === "camtrapDp") {
      this.camtrapDpForm.enable({ emitEvent: false });
      this.applyLicenseRule();
    } else {
      this.camtrapDpForm.disable({ emitEvent: false });
    }
  }

  protected isCaptureMethodSelected(method: CamtrapDpCaptureMethod): boolean {
    return this.camtrapDpForm.controls.projectCaptureMethod.value.includes(
      method,
    );
  }

  protected toggleCaptureMethod(
    method: CamtrapDpCaptureMethod,
    selected: boolean,
  ): void {
    const control = this.camtrapDpForm.controls.projectCaptureMethod;
    const current = control.value.filter((value) => value !== method);

    // We preserve the option order so that the value is predictable.
    const next = selected ? [...current, method] : current;
    control.setValue(
      this.captureMethodOptions
        .map((option) => option.value)
        .filter((value) => next.includes(value)),
    );
    control.markAsTouched();
  }

  protected addContributor(): void {
    this.contributors.push(this.createContributor());
    this.contributorAnnouncement.set(
      `Contributor ${this.contributors.length} added`,
    );

    afterNextRender(
      () => this.contributorNameInputs().at(-1)?.nativeElement.focus(),
      { injector: this.injector },
    );
  }

  protected removeContributor(index: number): void {
    if (this.contributors.length <= 1) {
      return;
    }

    this.contributors.removeAt(index);
    this.contributorAnnouncement.set(`Contributor ${index + 1} removed`);

    const focusIndex = Math.max(0, index - 1);
    afterNextRender(
      () => {
        const target =
          this.contributorNameInputs().at(focusIndex) ??
          this.addContributorButton();
        target?.nativeElement.focus();
      },
      { injector: this.injector },
    );
  }

  protected isInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.touched || control.dirty);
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

  private createContributor(): FormGroup<ContributorControls> {
    return new FormGroup<ContributorControls>({
      name: new FormControl("", {
        nonNullable: true,
        validators: [Validators.required],
      }),
      organization: new FormControl("", { nonNullable: true }),
      email: new FormControl("", {
        nonNullable: true,
        validators: [Validators.email],
      }),
      path: new FormControl("", {
        nonNullable: true,
        validators: [Validators.pattern(/^https:\/\/\S+$/)],
      }),
      role: new FormControl<CamtrapDpRole>("contributor", {
        nonNullable: true,
      }),
    });
  }

  /** Re-run after enabling the form, because enabling it re-enables every field. */
  private applyLicenseRule(): void {
    const emitProjectLicense = this.camtrapDpForm.controls.emitProjectLicense;
    if (!this.canEmitLicense()) {
      emitProjectLicense.setValue(false);
      emitProjectLicense.disable({ emitEvent: false });
    }
  }
}

function getPageInfo(subRoute: ExportRoute): IPageInfo {
  return {
    pageRoute: exportMenuItems[subRoute],
    category: exportCategories[subRoute],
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

AnnotationExportComponent.linkToRoute(getPageInfo("project"))
  .linkToRoute(getPageInfo("region"))
  .linkToRoute(getPageInfo("site"))
  .linkToRoute(getPageInfo("siteAndRegion"));

export { AnnotationExportComponent };
