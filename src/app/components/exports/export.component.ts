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
import { projectMenuItemActions } from "@components/projects/pages/details/details.component";
import { regionMenuItemActions } from "@components/regions/pages/details/details.component";
import {
  pointMenuItemActions,
  siteMenuItemActions,
} from "@components/sites/pages/details/details.component";
import { PageComponent } from "@helpers/page/pageComponent";
import { IPageInfo } from "@helpers/page/pageInfo";
import {
  hasRequiredAccessLevelOrHigher,
  PermissionLevel,
} from "@interfaces/apiInterfaces";
import {
  licenseWidgetMenuItem,
  permissionsWidgetMenuItem,
} from "@menu/widget.menus";
import { AssociationInjector } from "@models/ImplementsInjector";
import { Project } from "@models/Project";
import { Region } from "@models/Region";
import { Site } from "@models/Site";
import { FormlyFieldConfig, FormlyModule } from "@ngx-formly/core";
import { ASSOCIATION_INJECTOR } from "@services/association-injector/association-injector.tokens";
import { List } from "immutable";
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
  obfuscateLocations: FormControl<boolean>;
  contributors: FormArray<FormGroup<ContributorControls>>;
  projectCaptureMethod: FormControl<CamtrapDpCaptureMethod[]>;
  projectSamplingDesign: FormControl<CamtrapDpSamplingDesign>;
  emitProjectLicense: FormControl<boolean>;
  timezone: FormGroup;
}

interface TimezoneModel {
  forcedTimezone: string | null;
}

@Component({
  selector: "baw-annotation-export",
  templateUrl: "./export.component.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AnnotationSearchFormComponent, ReactiveFormsModule, FormlyModule],
})
class AnnotationExportComponent extends PageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly associationInjector: AssociationInjector =
    inject(ASSOCIATION_INJECTOR);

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

  protected readonly failure = signal(false);
  protected readonly project = signal<Project | null>(null);
  protected readonly region = signal<Region | null>(null);
  protected readonly site = signal<Site | null>(null);
  protected readonly searchParameters =
    signal<AnnotationSearchParameters | null>(null);
  protected readonly format = signal<ExportFormat>("camtrapDp");
  protected readonly contributorAnnouncement = signal("");

  /** The most specific model that the export is scoped to by the route. */
  protected readonly scopeModel = computed(
    () => this.site() ?? this.region() ?? this.project(),
  );

  protected readonly isProjectOwner = computed(() => {
    const accessLevel = this.project()?.accessLevel;
    return accessLevel
      ? hasRequiredAccessLevelOrHigher(PermissionLevel.owner, accessLevel)
      : false;
  });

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
    obfuscateLocations: new FormControl(false, { nonNullable: true }),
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

    const project = models[projectKey] as Project;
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
    this.applyPermissionRules();
  }

  protected get contributors(): FormArray<FormGroup<ContributorControls>> {
    return this.camtrapDpForm.controls.contributors;
  }

  protected updateSearchParameters(model: AnnotationSearchParameters): void {
    this.searchParameters.set(model);
    this.router.navigate([], { queryParams: model.toQueryParams() });
  }

  protected updateFormat(format: ExportFormat): void {
    this.format.set(format);

    // Disabled controls are excluded from validation, so hidden Camtrap DP
    // settings cannot invalidate a CSV export. Values are kept so that they
    // are restored when the user switches back to Camtrap DP.
    if (format === "camtrapDp") {
      this.camtrapDpForm.enable({ emitEvent: false });
      this.applyPermissionRules();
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
  private applyPermissionRules(): void {
    // Locations are always obfuscated for users who are not project owners.
    const obfuscateLocations = this.camtrapDpForm.controls.obfuscateLocations;
    if (!this.isProjectOwner()) {
      obfuscateLocations.setValue(true);
      obfuscateLocations.disable({ emitEvent: false });
    }

    const emitProjectLicense = this.camtrapDpForm.controls.emitProjectLicense;
    if (!this.canEmitLicense()) {
      emitProjectLicense.setValue(false);
      emitProjectLicense.disable({ emitEvent: false });
    }
  }
}

const menuItemActions = {
  project: projectMenuItemActions,
  region: regionMenuItemActions,
  site: siteMenuItemActions,
  siteAndRegion: pointMenuItemActions,
} satisfies Record<ExportRoute, unknown[]>;

function getPageInfo(subRoute: ExportRoute): IPageInfo {
  return {
    pageRoute: exportMenuItems[subRoute],
    category: exportCategories[subRoute],
    menus: {
      actions: List(menuItemActions[subRoute]),
      actionWidgets: List([permissionsWidgetMenuItem, licenseWidgetMenuItem]),
    },
    resolvers: {
      [projectKey]: projectResolvers.show,
      [regionKey]: regionResolvers.showOptional,
      [siteKey]: siteResolvers.showOptional,
      [searchParametersKey]: annotationSearchParametersResolvers.showOptional,
    },
    // We use client rendering because the location obfuscation option and the
    // "have not been verified by me" filter depend on the logged in user, which
    // is not known during SSR.
    renderMode: RenderMode.Client,
  };
}

AnnotationExportComponent.linkToRoute(getPageInfo("project"))
  .linkToRoute(getPageInfo("region"))
  .linkToRoute(getPageInfo("site"))
  .linkToRoute(getPageInfo("siteAndRegion"));

export { AnnotationExportComponent };
